const express = require("express");
const mongoose = require("mongoose");
const Complaint = require("../models/Complaint");

const router = express.Router();

const ALLOWED_CATEGORIES = [
  "Road",
  "Streetlight",
  "Garbage",
  "Water",
  "Drainage",
  "Other"
];
const ALLOWED_SEVERITIES = ["Low", "Medium", "High", "Critical"];
const ALLOWED_STATUSES = ["Pending", "In Progress", "Resolved"];

function isSafeHttpUrl(value) {
  if (!value || typeof value !== "string") return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function parseOptionalCoords(latitude, longitude) {
  const hasLat =
    latitude !== undefined && latitude !== null && String(latitude).trim() !== "";
  const hasLng =
    longitude !== undefined &&
    longitude !== null &&
    String(longitude).trim() !== "";

  if (!hasLat && !hasLng) {
    return { latitude: null, longitude: null };
  }

  if (hasLat !== hasLng) {
    return {
      error: "Latitude ane Longitude banne bharo athva banne khali rakho"
    };
  }

  const lat = Number(latitude);
  const lng = Number(longitude);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return {
      error: "Latitude (-90 thi 90) ane Longitude (-180 thi 180) sacha nakho"
    };
  }

  return { latitude: lat, longitude: lng };
}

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

    const cleanImageUrl = typeof imageUrl === "string" ? imageUrl.trim() : "";
    if (cleanImageUrl !== "" && !isSafeHttpUrl(cleanImageUrl)) {
      return res.status(400).json({
        success: false,
        message: "Photo link 'http://' athva 'https://' thi chalu thavi joiye"
      });
    }

    const coords = parseOptionalCoords(latitude, longitude);
    if (coords.error) {
      return res.status(400).json({
        success: false,
        message: coords.error
      });
    }

    const newComplaint = new Complaint({
      title,
      description,
      category,
      severity,
      location,
      ward,
      latitude: coords.latitude,
      longitude: coords.longitude,
      imageUrl: cleanImageUrl,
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

// 4. Status ane After-Fix Photo update karva mate (PATCH /api/complaints/:id/status)
router.patch("/:id/status", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid complaint ID"
      });
    }

    const { status, afterImageUrl } = req.body || {};

    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status khali Pending, In Progress, ke Resolved j hovo joiye"
      });
    }

    const updateData = { status };
    if (afterImageUrl !== undefined) {
      const cleanAfter =
        typeof afterImageUrl === "string" ? afterImageUrl.trim() : "";
      if (cleanAfter !== "" && !isSafeHttpUrl(cleanAfter)) {
        return res.status(400).json({
          success: false,
          message: "After photo link 'http://' athva 'https://' thi chalu thavi joiye"
        });
      }
      updateData.afterImageUrl = cleanAfter;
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

// 5. Existing complaint details Edit karva mate (PATCH /api/complaints/:id)
router.patch("/:id", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid complaint ID"
      });
    }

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

    const cleanTitle = typeof title === "string" ? title.trim() : "";
    const cleanDesc = typeof description === "string" ? description.trim() : "";
    const cleanLocation = typeof location === "string" ? location.trim() : "";

    if (!cleanTitle || !cleanDesc || !cleanLocation) {
      return res.status(400).json({
        success: false,
        message: "title, description, ane location khali na rahi shake"
      });
    }

    if (category !== undefined && !ALLOWED_CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category pasand kari chhe"
      });
    }

    if (severity !== undefined && !ALLOWED_SEVERITIES.includes(severity)) {
      return res.status(400).json({
        success: false,
        message: "Invalid severity pasand kari chhe"
      });
    }

    const updateData = {
      title: cleanTitle,
      description: cleanDesc,
      location: cleanLocation,
      ward:
        typeof ward === "string" && ward.trim() !== ""
          ? ward.trim()
          : "Ward 1",
      reportedBy:
        typeof reportedBy === "string" && reportedBy.trim() !== ""
          ? reportedBy.trim()
          : "Citizen"
    };

    if (category !== undefined) {
      updateData.category = category;
    }

    if (severity !== undefined) {
      updateData.severity = severity;
    }

    if (imageUrl !== undefined) {
      const cleanImageUrl = typeof imageUrl === "string" ? imageUrl.trim() : "";
      if (cleanImageUrl !== "" && !isSafeHttpUrl(cleanImageUrl)) {
        return res.status(400).json({
          success: false,
          message: "Photo link 'http://' athva 'https://' thi chalu thavi joiye"
        });
      }
      updateData.imageUrl = cleanImageUrl;
    }

    if (latitude !== undefined || longitude !== undefined) {
      const coords = parseOptionalCoords(latitude, longitude);
      if (coords.error) {
        return res.status(400).json({
          success: false,
          message: coords.error
        });
      }
      updateData.latitude = coords.latitude;
      updateData.longitude = coords.longitude;
    }

    const updatedComplaint = await Complaint.findByIdAndUpdate(
      req.params.id,
      updateData,
      { returnDocument: "after", runValidators: true }
    );

    if (!updatedComplaint) {
      return res.status(404).json({
        success: false,
        message: "Aa ID ni complaint nathi mali"
      });
    }

    res.json({
      success: true,
      message: "Complaint update thai gai!",
      data: updatedComplaint
    });
  } catch (error) {
    const statusCode = error.name === "ValidationError" ? 400 : 500;
    res.status(statusCode).json({
      success: false,
      message: "Complaint update karva ma error aavi",
      error: error.message
    });
  }
});

// 6. Complaint delete karva mate (DELETE /api/complaints/:id)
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