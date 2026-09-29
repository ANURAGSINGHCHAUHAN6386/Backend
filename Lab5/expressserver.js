import express from "express";
import { randomBytes, scryptSync } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const app = express();
const signupFilePath = fileURLToPath(new URL("./sighup.json", import.meta.url));

app.use(express.json());
app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "http://localhost:5173");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
        return res.sendStatus(204);
    }

    next();
});

// Save signup records in the JSON file.
app.post("/signup", async (req, res) => {
    const { name, email, password } = req.body;

    if (![name, email, password].every(value => typeof value === "string" && value.trim())) {
        return res.status(400).json({ message: "name, email and password are required" });
    }

    try {
        let signups;
        try {
            signups = JSON.parse(await readFile(signupFilePath, "utf8"));
        } catch (error) {
            if (error.code !== "ENOENT") {
                throw error;
            }

            signups = [];
        }

        const normalizedEmail = email.trim().toLowerCase();

        if (signups.some(user => user.email.toLowerCase() === normalizedEmail)) {
            return res.status(409).json({ message: "email is already registered" });
        }

        const salt = randomBytes(16).toString("hex");
        const passwordHash = `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
        const user = {
            id: Date.now(),
            name: name.trim(),
            email: normalizedEmail,
            passwordHash
        };

        signups.push(user);
        await writeFile(signupFilePath, `${JSON.stringify(signups, null, 2)}\n`);

        return res.status(201).json({
            message: "signup successful",
            user: { id: user.id, name: user.name, email: user.email }
        });
    } catch (error) {
        console.error("Could not save signup:", error);
        return res.status(500).json({ message: "could not save signup" });
    }
});

const userdata = [
    { id: 1, name: "John", age: 30 },
    { id: 2, name: "Jane", age: 25 },
    { id: 3, name: "Bob", age: 35 }
];

// GET all users
app.get("/users", (req, res) => {
    res.status(200).json({
        message: "welcome to the user api",
        data: userdata
    });
});

// POST new user
app.post("/users", (req, res) => {
    const { id, name, age } = req.body;

    userdata.push({ id, name, age });

    res.status(201).json({
        message: "user added successfully",
        data: userdata
    });
});

// PUT user
app.put("/users/:id", (req, res) => {
    const { id } = req.params;
    const { name, age } = req.body;

    const user = userdata.find(user => user.id == id);

    if (!user) {
        return res.status(404).json({
            message: "user not found"
        });
    }

    user.name = name;
    user.age = age;

    res.status(200).json({
        message: "user updated successfully",
        data: user
    });
});

// MSG route
app.get("/msg/:id", (req, res) => {
    const { id } = req.params;

    res.status(200).json({
        message: "your msg is",
        data: id
    });
});

app.listen(3000, () => {
    console.log("Server is running on port number 3000");
});