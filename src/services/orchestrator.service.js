const crypto = require("crypto");

// Envía un POST con JSON a otro microservicio y devuelve su respuesta
async function postJson(url, body) {
  const timeoutMs = Number(process.env.REQUEST_TIMEOUT_MS) || 15000;

  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (err) {
    // El servicio no ha respondido a tiempo
    if (err.name === "TimeoutError") {
      const error = new Error(`Timeout llamando a ${url}`);
      error.code = "TIMEOUT";
      throw error;
    }
    // El servicio no está disponible (apagado, URL incorrecta...)
    const error = new Error(`No se puede conectar con ${url}`);
    error.code = "BAD_GATEWAY";
    throw error;
  }

  // El servicio ha respondido, pero con un código de error
  if (!response.ok) {
    const error = new Error(`${url} respondió ${response.status}`);
    error.code = "BAD_GATEWAY";
    throw error;
  }

  return response.json();
}

// Ejecuta el flujo completo: adquisición y predicción
async function execute() {
  // Identificador para seguir esta ejecución en los logs de los servicios
  const correlationId = crypto.randomUUID();
  console.log("Nueva ejecución:", correlationId);

  // Fase 1: obtener una muestra nueva del acquisition-service
  const sample = await postJson(`${process.env.ACQUISITION_URL}/samples`, {});
  console.log("Muestra recibida:", sample.dataId, sample.features);

  // Fase 2: pedir la predicción al prediction-service
  const prediction = await postJson(`${process.env.PREDICTION_URL}/predictions`, {
    features: sample.features,
    meta: {
      dataId: sample.dataId,
      source: "orchestrator",
      correlationId: correlationId
    }
  });
  console.log("Predicción recibida:", prediction.predictionId, prediction.prediction);

  // Resultado compacto según el contrato
  return {
    dataId: sample.dataId,
    predictionId: prediction.predictionId,
    prediction: prediction.prediction,
    timestamp: prediction.timestamp
  };
}

module.exports = {
  execute
};