const mongoose = require("mongoose");

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 1000 },
});

const Counter = mongoose.model("Counter", counterSchema);

async function getNextIncidentCode() {
  const doc = await Counter.findByIdAndUpdate(
    "incident",
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return `INC-${doc.seq}`;
}

module.exports = { Counter, getNextIncidentCode };
