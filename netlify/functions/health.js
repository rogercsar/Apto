/**
 * Netlify Function: health
 * Endpoint dedicado de verificação de integridade da plataforma Apto.
 */

exports.handler = async () => {
  return {
    statusCode: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      status: 'healthy',
      platform: 'Apto',
      service: 'apto-netlify-functions',
      timestamp: new Date().toISOString(),
    }),
  };
};
