const path = require("path");
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const complaintRoutes = require("./routes/complaintRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Test route: server ane database banne live chhe ke nahi te check karva mate
app.get("/", (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.json({
    success: true,
    message: "FixMyCity 3D Backend Server is LIVE!",
    database: dbConnected ? "Connected" : "Not Connected"
  });
});

// Main Complaints API
app.use("/api/complaints", complaintRoutes);

// Pehla MongoDB sathe connect thashe, pachhi server chalu thashe
async function startServer() {
  if (!process.env.MONGO_URI) {
    console.log("ERROR: .env file ma MONGO_URI nathi mali! Check kar ke .env file 'backend' folder ni andar j chhe.");
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB Database Connected Successfully!");

    app.listen(PORT, () => {
      console.log("Server running at http://localhost:" + PORT);
    });
  } catch (error) {
    console.log("MongoDB Connection Failed!");
    console.log(error.message);
    process.exit(1);
  }
}

startServer();