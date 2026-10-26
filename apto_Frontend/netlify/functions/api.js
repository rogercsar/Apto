/**
 * Netlify Function: api
 * Ponto de entrada central para rotas /api/* na hospedagem Netlify da plataforma Apto.
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, X-Empresa-Id, X-CSRFToken',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
  'Access-Control-Max-Age': '86400',
};

exports.handler = async (event, context) => {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: CORS_HEADERS,
      body: '',
    };
  }

  const path = event.path.replace(/^\/\.netlify\/functions\/api\/?/, '').replace(/^\/api\/?/, '');
  const method = event.httpMethod;

  if (path === 'health' || path === '') {
    return {
      statusCode: 200,
      headers: {
        ...CORS_HEADERS,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        status: 'healthy',
        platform: 'Apto',
        version: '1.0.0',
        environment: process.env.NODE_ENV || 'production',
        timestamp: new Date().toISOString(),
        supabase_configured: !!process.env.SUPABASE_URL,
        backend_proxy_configured: !!(process.env.BACKEND_URL || process.env.VITE_API_BASE_URL_API),
      }),
    };
  }

  const backendBaseUrl = (process.env.BACKEND_URL || process.env.VITE_API_BASE_URL_API || '').replace(/\/$/, '');

  if (backendBaseUrl) {
    try {
      const targetUrl = `${backendBaseUrl}/${path}${event.rawQuery ? `?${event.rawQuery}` : ''}`;
      
      const forwardHeaders = { ...event.headers };
      delete forwardHeaders.host;
      delete forwardHeaders['x-forwarded-for'];
      delete forwardHeaders['x-forwarded-proto'];

      const fetchOptions = {
        method,
        headers: forwardHeaders,
      };

      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && event.body) {
        fetchOptions.body = event.isBase64Encoded 
          ? Buffer.from(event.body, 'base64') 
          : event.body;
      }

      const response = await fetch(targetUrl, fetchOptions);
      const data = await response.text();

      const responseHeaders = { ...CORS_HEADERS };
      const contentType = response.headers.get('content-type');
      if (contentType) responseHeaders['Content-Type'] = contentType;

      return {
        statusCode: response.status,
        headers: responseHeaders,
        body: data,
      };
    } catch (proxyError) {
      console.error('[Netlify Function API Proxy Error]:', proxyError);
      return {
        statusCode: 502,
        headers: {
          ...CORS_HEADERS,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          erro: 'Erro de comunicação com o backend da plataforma Apto',
          detalhes: proxyError.message,
        }),
      };
    }
  }

  return {
    statusCode: 200,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      mensagem: 'Netlify Function da plataforma Apto ativa.',
      rota: path,
      metodo: method,
      aviso: 'Para conectar ao backend da Apto, configure a variável de ambiente BACKEND_URL no painel da Netlify ou use o banco Supabase configurado.',
    }),
  };
};
