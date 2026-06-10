import mongoose from "mongoose";
import dotenv from "dotenv";
import { User } from "./models/User";

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI;

async function seedAdmin() {
  try {
    await mongoose.connect(MONGODB_URI as string);
    console.log("Connected to database at:", MONGODB_URI);

    const admins = [
      { name: "B2 Pro Admin", email: "admin@b2pro.com", password: "Admin@123" },
      { name: "Super Admin", email: "admin@healthcare.com", password: "SecureAdminPassword123!" },
      { name: "Super Admin", email: "admin@gmail.com", password: "SecureAdminPassword123!" }
    ];

    for (const adminData of admins) {
      const existingUser = await User.findOne({ email: adminData.email });
      if (existingUser) {
        // Update password to ensure it is SecureAdminPassword123!
        existingUser.password = adminData.password;
        await existingUser.save();
        console.log(`Updated password for existing admin: ${adminData.email}`);
      } else {
        // Create new admin
        const adminUser = new User({
          name: adminData.name,
          email: adminData.email,
          password: adminData.password,
          role: "admin",
        });
        await adminUser.save();
        console.log(`Created new admin: ${adminData.email}`);
      }
    }

    console.log("Seeding complete! Log in credentials:");
    console.log("Email: admin@b2pro.com       Password: Admin@123");
    console.log("Email: admin@healthcare.com  Password: SecureAdminPassword123!");
    console.log("Email: admin@gmail.com       Password: SecureAdminPassword123!");
    process.exit(0);
  } catch (error) {
    console.error("Error seeding admin:", error);
    process.exit(1);
  }
}

seedAdmin();
