import { User } from "../models/User";
import { Appointment } from "../models/Appointment";
import { Doctor } from "../models/Doctor";
import { Service } from "../models/Service";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "supersecretjwtkey123!";

// Define schema as typeDefs string
export const typeDefs = `#graphql
  type User {
    id: ID!
    name: String!
    email: String!
    phone: String
    role: String!
    createdAt: String!
    updatedAt: String!
  }

  type Appointment {
    id: ID!
    patientName: String!
    patientEmail: String!
    patientPhone: String!
    department: String!
    doctor: String!
    date: String!
    notes: String
    status: String!
    patientId: ID
    createdAt: String!
    updatedAt: String!
  }

  type Doctor {
    id: ID!
    name: String!
    email: String!
    phone: String!
    department: String!
    specialization: String
    experience: String
    successRate: String
    image: String
    about: String
    skills: [String!]!
    achievements: [String!]!
    status: String!
    createdAt: String!
    updatedAt: String!
  }

  type Service {
    id: ID!
    title: String!
    description: String!
    icon: String!
    color: String
    image: String
    status: String!
    createdAt: String!
    updatedAt: String!
  }

  type News {
    id: ID!
    title: String!
    description: String!
    category: String!
    image: String
    date: String!
    status: String!
    createdAt: String!
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  type Query {
    me: User
    myAppointments: [Appointment!]!
    doctors: [Doctor!]!
    doctor(id: ID!): Doctor
    services: [Service!]!
    news: [News!]!
  }

  type Mutation {
    register(name: String!, email: String!, phone: String, password: String!): AuthPayload!
    login(email: String!, password: String!): AuthPayload!
    bookAppointment(
      patientName: String!
      patientEmail: String!
      patientPhone: String!
      department: String!
      doctor: String!
      date: String!
      notes: String
    ): Appointment!
  }
`;

// Helper to map a doctor document to GraphQL shape
function mapDoctor(doc: any) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    phone: doc.phone,
    department: doc.department,
    specialization: doc.specialization ?? null,
    experience: doc.experience ?? null,
    successRate: doc.successRate ?? null,
    image: doc.image ?? null,
    about: doc.about ?? null,
    skills: doc.skills ?? [],
    achievements: doc.achievements ?? [],
    status: doc.status,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

// Define resolvers
export const resolvers = {
  Query: {
    me: async (_: any, __: any, context: any) => {
      if (!context.user) {
        throw new Error("Authentication required");
      }
      const user = await User.findById(context.user.id);
      if (!user) {
        throw new Error("User not found");
      }
      return {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      };
    },

    myAppointments: async (_: any, __: any, context: any) => {
      if (!context.user) {
        throw new Error("Authentication required");
      }
      const appointments = await Appointment.find({ patientId: context.user.id }).sort({ date: 1 });
      return appointments.map((app) => ({
        id: app._id.toString(),
        patientName: app.patientName,
        patientEmail: app.patientEmail,
        patientPhone: app.patientPhone,
        department: app.department,
        doctor: app.doctor,
        date: app.date.toISOString(),
        notes: app.notes,
        status: app.status,
        patientId: app.patientId ? app.patientId.toString() : null,
        createdAt: app.createdAt.toISOString(),
        updatedAt: app.updatedAt.toISOString(),
      }));
    },

    doctors: async () => {
      const docs = await Doctor.find({ status: "active" }).sort({ name: 1 });
      return docs.map(mapDoctor);
    },

    doctor: async (_: any, { id }: { id: string }) => {
      const doc = await Doctor.findById(id);
      if (!doc) return null;
      return mapDoctor(doc);
    },

    services: async () => {
      const services = await Service.find({ status: "active" }).sort({ title: 1 });
      return services.map((s) => ({
        id: s._id.toString(),
        title: s.title,
        description: s.description,
        icon: s.icon,
        color: s.color ?? null,
        image: s.image ?? null,
        status: s.status,
        createdAt: s.createdAt.toISOString(),
        updatedAt: s.updatedAt.toISOString(),
      }));
    },

    news: async () => {
      const { News } = await import("../models/News");
      const items = await News.find({ status: "active" }).sort({ createdAt: -1 }).limit(6);
      return items.map((n: any) => ({
        id: n._id.toString(),
        title: n.title,
        description: n.description,
        category: n.category,
        image: n.image ?? null,
        date: n.date,
        status: n.status,
        createdAt: n.createdAt.toISOString(),
      }));
    },
  },

  Mutation: {
    register: async (_: any, { name, email, phone, password }: any) => {
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        throw new Error("User with this email already exists");
      }

      const user = new User({
        name,
        email,
        phone,
        password,
        role: "patient", // Only patient registration allowed via GraphQL
      });

      await user.save();

      const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, {
        expiresIn: "7d",
      });

      return {
        token,
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          createdAt: user.createdAt.toISOString(),
          updatedAt: user.updatedAt.toISOString(),
        },
      };
    },

    login: async (_: any, { email, password }: any) => {
      const user = await User.findOne({ email });
      if (!user) {
        throw new Error("Invalid email or password");
      }

      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        throw new Error("Invalid email or password");
      }

      const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, {
        expiresIn: "7d",
      });

      return {
        token,
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          createdAt: user.createdAt.toISOString(),
          updatedAt: user.updatedAt.toISOString(),
        },
      };
    },

    bookAppointment: async (
      _: any,
      { patientName, patientEmail, patientPhone, department, doctor, date, notes }: any,
      context: any
    ) => {
      const parsedDate = new Date(date);
      if (isNaN(parsedDate.getTime())) {
        throw new Error("Invalid date format. Use YYYY-MM-DD or ISO string");
      }

      const appointment = new Appointment({
        patientName,
        patientEmail,
        patientPhone,
        department,
        doctor,
        date: parsedDate,
        notes,
        status: "pending",
        patientId: context.user ? context.user.id : undefined,
      });

      await appointment.save();

      return {
        id: appointment._id.toString(),
        patientName: appointment.patientName,
        patientEmail: appointment.patientEmail,
        patientPhone: appointment.patientPhone,
        department: appointment.department,
        doctor: appointment.doctor,
        date: appointment.date.toISOString(),
        notes: appointment.notes,
        status: appointment.status,
        patientId: appointment.patientId ? appointment.patientId.toString() : null,
        createdAt: appointment.createdAt.toISOString(),
        updatedAt: appointment.updatedAt.toISOString(),
      };
    },
  },
};
