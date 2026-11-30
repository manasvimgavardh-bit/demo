const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const app = express();

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || "*"
}));

app.use(express.json({ limit: "10kb" }));

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_KEY;

const DATA_DIR = process.env.DATA_DIR || __dirname;

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const FILE_PATH = path.join(
  DATA_DIR,
  "temperatures.json"
);

// Create file if it doesn't exist
if (!fs.existsSync(FILE_PATH)) {
  fs.writeFileSync(FILE_PATH, "[]");
}

// Read JSON storage
function readData() {
  return JSON.parse(
    fs.readFileSync(FILE_PATH, "utf8")
  );
}

// Write JSON storage
function saveData(data) {
  const tempPath = FILE_PATH + ".tmp";

  fs.writeFileSync(
    tempPath,
    JSON.stringify(data, null, 2)
  );

  fs.renameSync(tempPath, FILE_PATH);
}

// Health endpoint
app.get("/", (req, res) => {
  res.send("ESP32 Temperature Backend Running");
});

app.get("/health", (req, res) => {
  res.json({ status: "OK" });
});

// Receive ESP32 sensor data
app.post("/api/temperature", (req, res) => {
  try {

    // Verify API key
    if (
      !API_KEY ||
      req.get("X-API-Key") !== API_KEY
    ) {
      return res.status(401).json({
        error: "Unauthorized"
      });
    }

    const {
      device,
      temperature,
      humidity
    } = req.body;

    // Validate device
    if (
      typeof device !== "string" ||
      device.trim().length === 0
    ) {
      return res.status(400).json({
        error: "Invalid device"
      });
    }

    // Validate sensor readings
    if (
      typeof temperature !== "number" ||
      typeof humidity !== "number" ||
      !Number.isFinite(temperature) ||
      !Number.isFinite(humidity) ||
      temperature < -40 ||
      temperature > 80 ||
      humidity < 0 ||
      humidity > 100
    ) {
      return res.status(400).json({
        error: "Invalid temperature or humidity"
      });
    }

    // Create record
    const record = {
      device,
      temperature,
      humidity,
      timestamp: new Date().toISOString()
    };

    // Read existing data
    const readings = readData();

    // Append new reading
    readings.push(record);

    // Save file
    saveData(readings);

    console.log("New sensor reading:", record);

    return res.status(201).json({
      message: "Temperature saved successfully",
      data: record
    });

  } catch (error) {

    console.error("Storage error:", error);

    return res.status(500).json({
      error: "Unable to save temperature"
    });
  }
});

// Get all temperature history
app.get("/api/temperatures", (req, res) => {
  try {

    const readings = readData();

    res.json(readings);

  } catch (error) {

    console.error(error);

    res.status(500).json({
      error: "Unable to read temperature history"
    });
  }
});

// Get latest reading
app.get("/api/temperature/latest", (req, res) => {
  try {

    const readings = readData();

    const latest =
      readings.length > 0
        ? readings[readings.length - 1]
        : null;

    res.json(latest);

  } catch (error) {

    res.status(500).json({
      error: "Unable to retrieve latest reading"
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(
    `Server running on port ${PORT}`
  );
});