// netlify/functions/anp-proxy.js
//
// ?tipo=municipio         → vendas anuais por município 1990-2024 (LITROS)
// ?tipo=mensal&ano=YYYY   → vendas mensais por UF do ano (M³)
// ?tipo=geojson           → GeoJSON estados brasileiros (proxy CORS)

exports.handler = async (event) => {
  const { tipo, ano } = event.queryStringParameters || {};
  let url, maxAge, encoding = 'windows-1252', isJson = false;

  if (tipo === 'municipio') {
    url    = 'https://www.gov.br/anp/pt-br/centrais-de-conteudo/dados-abertos/arquivos/vdpb/vaehdpm/querosene-de-aviacao/vendas-anuais-de-querosene-de-aviacao-por-municipio.csv';
    maxAge = 60 * 60 * 24 * 7;
  } else if (tipo === 'mensal') {
    const y = parseInt(ano);
    if (!y || y < 2000 || y > 2030)
      return { statusCode: 400, headers: cors(), body: 'Ano inválido' };
    url    = `https://www.gov.br/anp/pt-br/centrais-de-conteudo/dados-abertos/arquivos/vendas-querosene-aviacao-m3-${y}.csv`;
    maxAge = 60 * 60 * 24;
  } else if (tipo === 'geojson') {
    // GeoJSON oficial dos estados brasileiros — Natural Earth / click_that_hood
    url      = 'https://raw.githubusercontent.com/codeforamerica/click_that_hood/master/public/data/brazil-states.geojson';
    maxAge   = 60 * 60 * 24 * 30; // cache 30 dias
    encoding = 'utf-8';
    isJson   = true;
  } else {
    return { statusCode: 400, headers: cors(), body: 'tipo= deve ser "municipio", "mensal" ou "geojson"' };
  }

  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': 'QAV-Dashboard/5.0 (dados publicos)' }
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);

    let body;
    if (isJson) {
      body = await r.text();
    } else {
      const buf  = await r.arrayBuffer();
      body = new TextDecoder(encoding).decode(buf);
    }

    const ct = isJson ? 'application/json; charset=utf-8' : 'text/csv; charset=utf-8';
    return {
      statusCode: 200,
      headers: { ...cors(), 'Content-Type': ct, 'Cache-Control': `public, max-age=${maxAge}` },
      body,
    };
  } catch (e) {
    return { statusCode: 502, headers: cors(), body: JSON.stringify({ error: e.message }) };
  }
};

function cors() {
  return { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,OPTIONS' };
}
