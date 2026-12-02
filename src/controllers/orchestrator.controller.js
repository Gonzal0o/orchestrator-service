const orchestratorService = require("../services/orchestrator.service");

function health(req, res) {
  res.status(200).json({
    status: "ok",
    service: "orchestrator-service"
  });
}

async function createExecution(req, res) {
  try {
    // Ejecutar el flujo completo
    const result = await orchestratorService.execute();

    // Respuesta compacta para el frontend
    res.status(200).json(result);
  } catch (error) {
    console.error(error.message);

    // 504: algún servicio ha tardado demasiado
    if (error.code === "TIMEOUT") {
      return res.status(504).json({ message: error.message });
    }

    // 502: algún servicio ha respondido con error o no está disponible
    if (error.code === "BAD_GATEWAY") {
      return res.status(502).json({ message: error.message });
    }

    // 500: error inesperado en el propio orquestador
    res.status(500).json({ message: "Internal server error" });
  }
}

module.exports = {
  health,
  createExecution
};