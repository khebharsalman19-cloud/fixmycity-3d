const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Test route: server chalu chhe ke nahi te check karva mate
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "FixMyCity 3D Backend Server is LIVE!"
  });
});

app.listen(PORT, () => {
  console.log("Server running at http://localhost:" + PORT);
});