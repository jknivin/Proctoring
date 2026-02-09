const express = require("express");
const mongoose = require("mongoose");
const sessionRoute = require("./routes/session");
const cors = require("cors");

mongoose.connect("mongodb://localhost:27017/proctor");

const app = express();
app.use(cors());
app.use(express.json());
app.use("/sessions", sessionRoute);

app.listen(5000, () => console.log("Server running"));
