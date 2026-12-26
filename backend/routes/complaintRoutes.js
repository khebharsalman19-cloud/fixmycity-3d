const express = require("express");
const mongoose = require("mongoose");
const Complaint = require("../models/Complaint");

const router = express.Router();

// 1. Badhi complaints lavva mate (GET /api/complaints)
router.get("/", async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.category) {
      filter.category = req.query.category;
    }

    const complaints = await Complaint.find(filter).sort({ createdAt: -1 });
    res.json({
      success: true,
      count: complaints.length,
      data: complaints
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Complaints lavva ma error aavi",
      error: error.message
    });
  }
});

// 2. Navi complaint database ma save karva mate (POST /api/complaints)
router.post("/", async (req, res) => {
  try {
    const {
      title,
      description,
      category,
      severity,
      location,
      ward,
      latitude,
      longitude,
      imageUrl,
      reportedBy
    } = req.body || {};

    if (!title || !description || !location) {
      return res.status(400).json({
        success: false,
        message: "title, description, ane location bharva jaruri chhe"
      });
    }

    const newComplaint = new Complaint({
      title,
      description,
      category,
      severity,
      location,
      ward,
      latitude,
      longitude,
      imageUrl,
      reportedBy
    });

    const savedComplaint = await newComplaint.save();

    res.status(201).json({
      success: true,
      message: "Complaint MongoDB ma save thai gai!",
      data: savedComplaint
    });
  } catch (error) {
    const statusCode = error.name === "ValidationError" ? 400 : 500;
    res.status(statusCode).json({
      success: false,
      message: "Complaint save karva ma error aavi",
      error: error.message
    });
  }
});

// 3. Upvote ("Me Too") +1 karva mate (PATCH /api/complaints/:id/upvote)
router.patch("/:id/upvote", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid complaint ID"
      });
    }

    const updatedComplaint = await Complaint.findByIdAndUpdate(
      req.params.id,
      { $inc: { upvotes: 1 } },
      { returnDocument: "after" }
    );

    if (!updatedComplaint) {
      return res.status(404).json({
        success: false,
        message: "Aa ID ni complaint nathi mali"
      });
    }

    res.json({
      success: true,
      message: "Upvote thai gayu!",
      data: updatedComplaint
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Upvote karva ma error aavi",
      error: error.message
    });
  }
});

// 4. Status badalva mate (PATCH /api/complaints/:id/status)
router.patch("/:id/status", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid complaint ID"
      });
    }

    const { status, afterImageUrl } = req.body || {};
    const allowedStatus = ["Pending", "In Progress", "Resolved"];

    if (!allowedStatus.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status khali Pending, In Progress, ke Resolved j hovo joiye"
      });
    }

    const updateData = { status };
    if (afterImageUrl !== undefined) {
      updateData.afterImageUrl = afterImageUrl;
    }

    const updatedComplaint = await Complaint.findByIdAndUpdate(
      req.params.id,
      updateData,
      { returnDocument: "after" }
    );

    if (!updatedComplaint) {
      return res.status(404).json({
        success: false,
        message: "Aa ID ni complaint nathi mali"
      });
    }

    res.json({
      success: true,
      message: "Status update thai gayu!",
      data: updatedComplaint
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Status update karva ma error aavi",
      error: error.message
    });
  }
});

// 5. Complaint delete karva mate (DELETE /api/complaints/:id)
router.delete("/:id", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid complaint ID"
      });
    }

    const deletedComplaint = await Complaint.findByIdAndDelete(req.params.id);

    if (!deletedComplaint) {
      return res.status(404).json({
        success: false,
        message: "Aa ID ni complaint nathi mali"
      });
    }

    res.json({
      success: true,
      message: "Complaint delete thai gai!"
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Complaint delete karva ma error aavi",
      error: error.message
    });
  }
});

module.exports = router;