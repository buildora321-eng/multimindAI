import mongoose from "mongoose";
import { connectMongo } from "../../../shared/serviceRuntime.js";

export default () => connectMongo(mongoose);
