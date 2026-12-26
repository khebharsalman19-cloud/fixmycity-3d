const mongoose = require("mongoose");

const complaintSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Complaint title jaruri chhe"],
      trim: true
    },
    description: {
      type: String,
      required: [true, "Complaint description jaruri chhe"],
      trim: true
    },
    category: {
      type: String,
      enum: ["Road", "Streetlight", "Garbage", "Water", "Drainage", "Other"],
      default: "Other"
    },
    severity: {
      type: String,
      enum: ["Low", "Medium", "High", "Critical"],
      default: "Medium"
    },
    status: {
      type: String,
      enum: ["Pending", "In Progress", "Resolved"],
      default: "Pending"
    },
    location: {
      type: String,
      required: [true, "Location jaruri chhe"],
      trim: true
    },
    ward: {
      type: String,
      trim: true,
      default: "Ward 1"
    },
    latitude: {
      type: Number,
      default: null
    },
    longitude: {
      type: Number,
      default: null
    },
    imageUrl: {
      type: String,
      default: ""
    },
    afterImageUrl: {
      type: String,
      default: ""
    },
    upvotes: {
      type: Number,
      default: 0
    },
    reportedBy: {
      type: String,
      trim: true,
      default: "Citizen"
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Complaint", complaintSchema);