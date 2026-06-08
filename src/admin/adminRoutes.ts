import { Router, Response, Request } from "express";
import jwt from "jsonwebtoken";
import multer from "multer";
import path from "path";
import { User } from "../models/User";
import { Appointment } from "../models/Appointment";
import { Doctor } from "../models/Doctor";
import { Service } from "../models/Service";
import { News } from "../models/News";
import { ImageModel } from "../models/Image";
import { authenticateJWT, requireAdmin, AuthenticatedRequest } from "../middleware/auth";

const JWT_SECRET = process.env.JWT_SECRET || "supersecretjwtkey123!";
const ADMIN_SECRET_KEY = process.env.ADMIN_SECRET_KEY || "admin_registration_secret_key_change_me";

const router = Router();

// Public REST Route: Register a new Admin (Requires ADMIN_SECRET_KEY in header)
router.post("/register", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { name, email, password } = req.body;
    const clientSecret = req.headers["x-admin-secret"];

    if (!clientSecret || clientSecret !== ADMIN_SECRET_KEY) {
      res.status(403).json({ message: "Invalid admin registration secret key" });
      return;
    }

    if (!name || !email || !password) {
      res.status(400).json({ message: "Name, email and password are required" });
      return;
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      res.status(400).json({ message: "User with this email already exists" });
      return;
    }

    const admin = new User({
      name,
      email,
      password,
      role: "admin",
    });

    await admin.save();

    const token = jwt.sign({ id: admin._id, role: admin.role }, JWT_SECRET, {
      expiresIn: "7d",
    });

    res.status(201).json({
      message: "Admin registered successfully",
      token,
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      },
    });
  } catch (error: any) {
    res.status(500).json({ message: "Error registering admin", error: error.message });
  }
});

// Public REST Route: Admin Login
router.post("/login", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ message: "Email and password are required" });
      return;
    }

    const user = await User.findOne({ email });
    if (!user || user.role !== "admin") {
      res.status(401).json({ message: "Invalid email or password" });
      return;
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      res.status(401).json({ message: "Invalid email or password" });
      return;
    }

    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, {
      expiresIn: "7d",
    });

    res.json({
      message: "Admin login successful",
      token,
      admin: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error: any) {
    res.status(500).json({ message: "Error logging in admin", error: error.message });
  }
});

// Configure Multer storage in memory
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|webp|gif|svg/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (extname && mimetype) {
      cb(null, true);
    } else {
      cb(new Error("Only images (jpeg, jpg, png, webp, gif, svg) are allowed."));
    }
  },
});

// Public Route: Retrieve image directly from MongoDB
router.get("/images/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const img = await ImageModel.findById(req.params.id);
    if (!img) {
      res.status(404).send("Image not found");
      return;
    }
    res.set("Content-Type", img.contentType);
    res.send(img.data);
  } catch (error: any) {
    res.status(500).send("Error retrieving image");
  }
});

// Protected Admin Routes below
router.use(authenticateJWT);
router.use(requireAdmin);

// Image upload route (Protected)
router.post("/upload", (req: AuthenticatedRequest, res: Response) => {
  upload.single("image")(req, res, async (err: any) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ message: `Multer upload error: ${err.message}` });
    } else if (err) {
      return res.status(400).json({ message: err.message });
    }
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }
    try {
      const imageDoc = new ImageModel({
        filename: req.file.originalname,
        contentType: req.file.mimetype,
        data: req.file.buffer,
      });
      await imageDoc.save();
      const protocol = req.protocol;
      const host = req.get("host");
      const imageUrl = `${protocol}://${host}/admin/images/${imageDoc._id}`;
      return res.status(200).json({ url: imageUrl });
    } catch (uploadErr: any) {
      return res.status(500).json({ message: "Error saving image to database", error: uploadErr.message });
    }
  });
});

// Admin dashboard statistics
router.get("/dashboard-stats", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const totalPatients = await User.countDocuments({ role: "patient" });
    const totalAppointments = await Appointment.countDocuments();
    const pendingAppointments = await Appointment.countDocuments({ status: "pending" });
    const confirmedAppointments = await Appointment.countDocuments({ status: "confirmed" });
    const cancelledAppointments = await Appointment.countDocuments({ status: "cancelled" });

    res.json({
      totalPatients,
      totalAppointments,
      pendingAppointments,
      confirmedAppointments,
      cancelledAppointments,
    });
  } catch (error: any) {
    res.status(500).json({ message: "Error fetching statistics", error: error.message });
  }
});

// List all patient appointments with optional status query filtering
router.get("/appointments", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { status } = req.query;
    const filter: any = {};
    if (status) {
      filter.status = status;
    }

    const appointments = await Appointment.find(filter).sort({ date: 1 });
    res.json(appointments);
  } catch (error: any) {
    res.status(500).json({ message: "Error fetching appointments", error: error.message });
  }
});

// Update appointment status (confirm or cancel)
router.put("/appointments/:id", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status || !["pending", "confirmed", "cancelled"].includes(status)) {
      res.status(400).json({ message: "Invalid status value. Must be pending, confirmed, or cancelled." });
      return;
    }

    const appointment = await Appointment.findByIdAndUpdate(id, { status }, { new: true });
    if (!appointment) {
      res.status(404).json({ message: "Appointment not found" });
      return;
    }

    res.json({
      message: "Appointment updated successfully",
      appointment,
    });
  } catch (error: any) {
    res.status(500).json({ message: "Error updating appointment", error: error.message });
  }
});

// List all registered patients
router.get("/patients", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const patients = await User.find({ role: "patient" }).select("-password").sort({ createdAt: -1 });
    res.json(patients);
  } catch (error: any) {
    res.status(500).json({ message: "Error fetching patients", error: error.message });
  }
});

// List all doctors
router.get("/doctors", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctors = await Doctor.find().sort({ createdAt: -1 });
    res.json(doctors);
  } catch (error: any) {
    res.status(500).json({ message: "Error fetching doctors", error: error.message });
  }
});

// Add a new doctor
router.post("/doctors", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { name, email, phone, department, specialization, experience, successRate, image, about, skills, achievements } = req.body;

    if (!name || !email || !phone || !department) {
      res.status(400).json({ message: "Name, email, phone, and department are required." });
      return;
    }

    const existingDoctor = await Doctor.findOne({ email });
    if (existingDoctor) {
      res.status(400).json({ message: "Doctor with this email already exists." });
      return;
    }

    const doctor = new Doctor({
      name,
      email,
      phone,
      department,
      specialization,
      experience,
      successRate,
      image,
      about,
      skills: Array.isArray(skills) ? skills : [],
      achievements: Array.isArray(achievements) ? achievements : [],
    });

    await doctor.save();
    res.status(201).json({
      message: "Doctor added successfully",
      doctor,
    });
  } catch (error: any) {
    res.status(500).json({ message: "Error adding doctor", error: error.message });
  }
});

// Delete a doctor
router.delete("/doctors/:id", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const doctor = await Doctor.findByIdAndDelete(id);

    if (!doctor) {
      res.status(404).json({ message: "Doctor not found" });
      return;
    }

    res.json({
      message: "Doctor deleted successfully",
      doctor,
    });
  } catch (error: any) {
    res.status(500).json({ message: "Error deleting doctor", error: error.message });
  }
});

// Update a doctor (including status)
router.put("/doctors/:id", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { name, email, phone, department, specialization, status, experience, successRate, image, about, skills, achievements } = req.body;

    if (!name || !email || !phone || !department) {
      res.status(400).json({ message: "Name, email, phone, and department are required." });
      return;
    }

    if (status && !["active", "inactive"].includes(status)) {
      res.status(400).json({ message: "Invalid status value. Must be active or inactive." });
      return;
    }

    // Check if another doctor has the same email
    const existingDoctor = await Doctor.findOne({ email, _id: { $ne: id } });
    if (existingDoctor) {
      res.status(400).json({ message: "Another doctor with this email already exists." });
      return;
    }

    const doctor = await Doctor.findByIdAndUpdate(
      id,
      {
        name, email, phone, department, specialization, status,
        experience, successRate, image, about,
        skills: Array.isArray(skills) ? skills : [],
        achievements: Array.isArray(achievements) ? achievements : [],
      },
      { new: true }
    );

    if (!doctor) {
      res.status(404).json({ message: "Doctor not found" });
      return;
    }

    res.json({
      message: "Doctor updated successfully",
      doctor,
    });
  } catch (error: any) {
    res.status(500).json({ message: "Error updating doctor", error: error.message });
  }
});

// --- SERVICES ROUTES ---

// List all services
router.get("/services", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const services = await Service.find().sort({ createdAt: -1 });
    res.json(services);
  } catch (error: any) {
    res.status(500).json({ message: "Error fetching services", error: error.message });
  }
});

// Add a service
router.post("/services", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { title, description, icon, color, image, status } = req.body;

    if (!title || !description || !icon) {
      res.status(400).json({ message: "Title, description, and icon are required." });
      return;
    }

    const service = new Service({
      title,
      description,
      icon,
      color,
      image,
      status: status || "active",
    });

    await service.save();
    res.status(201).json({
      message: "Service added successfully",
      service,
    });
  } catch (error: any) {
    res.status(500).json({ message: "Error adding service", error: error.message });
  }
});

// Update a service
router.put("/services/:id", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { title, description, icon, color, image, status } = req.body;

    if (!title || !description || !icon) {
      res.status(400).json({ message: "Title, description, and icon are required." });
      return;
    }

    if (status && !["active", "inactive"].includes(status)) {
      res.status(400).json({ message: "Invalid status value. Must be active or inactive." });
      return;
    }

    const service = await Service.findByIdAndUpdate(
      id,
      { title, description, icon, color, image, status },
      { new: true }
    );

    if (!service) {
      res.status(404).json({ message: "Service not found" });
      return;
    }

    res.json({
      message: "Service updated successfully",
      service,
    });
  } catch (error: any) {
    res.status(500).json({ message: "Error updating service", error: error.message });
  }
});

// Delete a service
router.delete("/services/:id", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const service = await Service.findByIdAndDelete(id);

    if (!service) {
      res.status(404).json({ message: "Service not found" });
      return;
    }

    res.json({
      message: "Service deleted successfully",
      service,
    });
  } catch (error: any) {
    res.status(500).json({ message: "Error deleting service", error: error.message });
  }
});

// --- NEWS/EVENTS ROUTES ---

// List all news/events
router.get("/news", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const news = await News.find().sort({ createdAt: -1 });
    res.json(news);
  } catch (error: any) {
    res.status(500).json({ message: "Error fetching news", error: error.message });
  }
});

// Add a news/event item
router.post("/news", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { title, description, category, image, date, status } = req.body;

    if (!title || !description || !category || !date) {
      res.status(400).json({ message: "Title, description, category, and date are required." });
      return;
    }

    if (category && !["News", "Events"].includes(category)) {
      res.status(400).json({ message: "Invalid category value. Must be News or Events." });
      return;
    }

    const newsItem = new News({
      title,
      description,
      category,
      image,
      date,
      status: status || "active",
    });

    await newsItem.save();
    res.status(201).json({
      message: "News/Event item added successfully",
      news: newsItem,
    });
  } catch (error: any) {
    res.status(500).json({ message: "Error adding news item", error: error.message });
  }
});

// Update a news/event item
router.put("/news/:id", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { title, description, category, image, date, status } = req.body;

    if (!title || !description || !category || !date) {
      res.status(400).json({ message: "Title, description, category, and date are required." });
      return;
    }

    if (category && !["News", "Events"].includes(category)) {
      res.status(400).json({ message: "Invalid category value. Must be News or Events." });
      return;
    }

    if (status && !["active", "inactive"].includes(status)) {
      res.status(400).json({ message: "Invalid status value. Must be active or inactive." });
      return;
    }

    const newsItem = await News.findByIdAndUpdate(
      id,
      { title, description, category, image, date, status },
      { new: true }
    );

    if (!newsItem) {
      res.status(404).json({ message: "News/Event item not found" });
      return;
    }

    res.json({
      message: "News/Event item updated successfully",
      news: newsItem,
    });
  } catch (error: any) {
    res.status(500).json({ message: "Error updating news item", error: error.message });
  }
});

// Delete a news/event item
router.delete("/news/:id", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const newsItem = await News.findByIdAndDelete(id);

    if (!newsItem) {
      res.status(404).json({ message: "News/Event item not found" });
      return;
    }

    res.json({
      message: "News/Event item deleted successfully",
      news: newsItem,
    });
  } catch (error: any) {
    res.status(500).json({ message: "Error deleting news item", error: error.message });
  }
});

export default router;
