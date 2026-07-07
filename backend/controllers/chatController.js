const Project = require('../models/projectModel');
const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

exports.chat = async (req, res) => {

  try {

    if (!req.isAuthenticated()) {
      return res.status(401).json({
        error: "Not Authorized"
      });
    }

    const userPrompt = req.body.message;
    const frontendRoute = req.body.route;
    const projectId = req.params.pid;

    let defaultPrompt = "";

    if (frontendRoute === `/main/react/${projectId}`) {

      defaultPrompt = `
You are an expert React developer.

Generate a COMPLETE React project.

IMPORTANT:
- Return ONLY valid JSON
- No markdown
- No explanations outside JSON
- Use React functional components
- Put all files inside src folder

Required format:

{
  "projectTitle": "",
  "explanation": "",
  "files": {
    "/src/App.js": {
      "code": ""
    }
  },
  "entryFilePath": "/src/App.js",
  "generatedFiles": []
}
`;

    } else {

      defaultPrompt = `
Generate a single page HTML/CSS/JS website.

Return ONLY valid JSON:

{
  "html": "",
  "css": "",
  "js": "",
  "explanation": ""
}
`;
    }

    const finalPrompt = `
${defaultPrompt}

USER REQUEST:
${userPrompt}
`;

const response = await ai.models.generateContent({
  model: "gemini-2.5-flash",
  contents: finalPrompt,
});

const text = response.text;

    console.log("Gemini Response Received");

    let obj;

    try {

      const cleanedText = text
        .replace(/```json/g, "")
        .replace(/```/g, "")
        .trim();

      obj = JSON.parse(cleanedText);

    } catch (parseError) {

      console.error("JSON Parse Error:", parseError);
      console.log(text);

      return res.status(500).json({
        error: "Invalid AI response format",
      });
    }

    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({
        error: "Project not found"
      });
    }

    const now = new Date();

    const formattedTime =
      `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const formattedDate =
      `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;

    project.chats.push({
      userprompt: userPrompt,
      airesponse: JSON.stringify(obj),
      text: obj.explanation || "",
      time: `${formattedTime} ${formattedDate}`
    });

    await project.save();

    console.log("Project Saved Successfully");

    return res.status(200).json(obj);

  } catch (error) {

    console.error("Chat Error:", error);

    return res.status(500).json({
      error: "Internal Server Error",
      details: error.message
    });
  }
};

exports.getchat = async (req, res) => {

  try {

    const { pid } = req.params;

    const project = await Project.findById(pid);

    if (!project) {
      return res.status(404).json({
        message: "Project not found"
      });
    }

    return res.status(200).json({
      chats: project.chats
    });

  } catch (error) {

    console.error(error);

    return res.status(500).json({
      message: "An error occurred while fetching project chats",
      error: error.message
    });
  }
};