import mongoose, { Schema, Document } from "mongoose";

export interface IDoctor extends Document {
  name: string;
  email: string;
  phone: string;
  department: string;
  specialization?: string;
  experience?: string;
  successRate?: string;
  image?: string;
  about?: string;
  skills?: string[];
  achievements?: string[];
  status: "active" | "inactive";
  createdAt: Date;
  updatedAt: Date;
}

const DoctorSchema = new Schema<IDoctor>(
  {
    name: {
      type: String,
      required: [true, "Doctor name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Doctor email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: [true, "Doctor phone number is required"],
      trim: true,
    },
    department: {
      type: String,
      required: [true, "Department is required"],
      trim: true,
    },
    specialization: {
      type: String,
      trim: true,
    },
    experience: {
      type: String,
      trim: true,
    },
    successRate: {
      type: String,
      trim: true,
    },
    image: {
      type: String,
      trim: true,
    },
    about: {
      type: String,
      trim: true,
    },
    skills: {
      type: [String],
      default: [],
    },
    achievements: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
  },
  {
    timestamps: true,
  }
);

export const Doctor = mongoose.model<IDoctor>("Doctor", DoctorSchema);
