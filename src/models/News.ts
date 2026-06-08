import mongoose, { Schema, Document } from "mongoose";

export interface INews extends Document {
  title: string;
  description: string;
  category: "News" | "Events";
  image?: string;
  date: string;
  status: "active" | "inactive";
  createdAt: Date;
  updatedAt: Date;
}

const NewsSchema = new Schema<INews>(
  {
    title: {
      type: String,
      required: [true, "News/Event title is required"],
      trim: true,
    },
    description: {
      type: String,
      required: [true, "News/Event description is required"],
      trim: true,
    },
    category: {
      type: String,
      enum: ["News", "Events"],
      default: "News",
    },
    image: {
      type: String,
      trim: true,
    },
    date: {
      type: String,
      required: [true, "Date string is required"],
      trim: true,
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

export const News = mongoose.model<INews>("News", NewsSchema);
