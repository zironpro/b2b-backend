import mongoose, { Schema, Document } from "mongoose";

export interface IAppointment extends Document {
  patientName: string;
  patientEmail: string;
  patientPhone: string;
  department: string;
  doctor: string;
  date: Date;
  notes?: string;
  status: "pending" | "confirmed" | "cancelled";
  patientId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const AppointmentSchema = new Schema<IAppointment>(
  {
    patientName: {
      type: String,
      required: [true, "Patient name is required"],
      trim: true,
    },
    patientEmail: {
      type: String,
      required: [true, "Patient email is required"],
      lowercase: true,
      trim: true,
    },
    patientPhone: {
      type: String,
      required: [true, "Patient phone number is required"],
      trim: true,
    },
    department: {
      type: String,
      required: [true, "Department is required"],
      trim: true,
    },
    doctor: {
      type: String,
      required: [true, "Doctor selection is required"],
      trim: true,
    },
    date: {
      type: Date,
      required: [true, "Appointment date is required"],
    },
    notes: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ["pending", "confirmed", "cancelled"],
      default: "pending",
    },
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

export const Appointment = mongoose.model<IAppointment>("Appointment", AppointmentSchema);
