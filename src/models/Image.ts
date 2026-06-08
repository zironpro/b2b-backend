import mongoose, { Document, Schema } from "mongoose";

export interface IImage extends Document {
  filename: string;
  contentType: string;
  data: Buffer;
  createdAt: Date;
  updatedAt: Date;
}

const ImageSchema = new Schema<IImage>(
  {
    filename: { type: String, required: true },
    contentType: { type: String, required: true },
    data: { type: Schema.Types.Buffer, required: true },
  },
  { timestamps: true }
);

export const ImageModel = mongoose.model<IImage>("Image", ImageSchema);
