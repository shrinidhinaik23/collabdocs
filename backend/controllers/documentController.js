const Document = require("../models/Document");
const Version = require("../models/Version");

const createDocument = async (req, res) => {
  try {
    const document = await Document.create({
      title: req.body.title || "Untitled Document",
      content: "",
      owner: req.user._id,
    });

    await Version.create({
      document: document._id,
      title: document.title,
      content: document.content,
      editedBy: req.user._id,
    });

    res.status(201).json(document);
  } catch (error) {
    console.error("Create document error:", error);
    res.status(500).json({ message: "Failed to create document" });
  }
};

const getMyDocuments = async (req, res) => {
  try {
    const documents = await Document.find({
      $or: [
        { owner: req.user._id },
        { "collaborators.user": req.user._id },
      ],
    }).sort({ updatedAt: -1 });

    res.json(documents);
  } catch (error) {
    console.error("Get documents error:", error);
    res.status(500).json({ message: "Failed to fetch documents" });
  }
};

const getDocumentById = async (req, res) => {
  try {
    const document = await Document.findById(req.params.id)
      .populate("owner", "name email")
      .populate("collaborators.user", "name email");

    if (!document) {
      return res.status(404).json({ message: "Document not found" });
    }

    const isOwner = document.owner._id.toString() === req.user._id.toString();
    const isCollaborator = document.collaborators.some(
      (c) => c.user._id.toString() === req.user._id.toString()
    );

    if (!isOwner && !isCollaborator) {
      return res.status(403).json({ message: "Access denied" });
    }

    res.json(document);
  } catch (error) {
    console.error("Get document by id error:", error);
    res.status(500).json({ message: "Failed to fetch document" });
  }
};

const updateDocument = async (req, res) => {
  try {
    const { title, content } = req.body;

    const document = await Document.findById(req.params.id);

    if (!document) {
      return res.status(404).json({ message: "Document not found" });
    }

    if (title !== undefined) document.title = title;
    if (content !== undefined) document.content = content;

    await document.save();

    await Version.create({
      document: document._id,
      title: document.title,
      content: document.content,
      editedBy: req.user._id,
    });

    res.json(document);
  } catch (error) {
    console.error("Update document error:", error);
    res.status(500).json({ message: "Failed to update document" });
  }
};

const getDocumentVersions = async (req, res) => {
  try {
    const versions = await Version.find({ document: req.params.id })
      .populate("editedBy", "name email")
      .sort({ createdAt: -1 });

    res.json(versions);
  } catch (error) {
    console.error("Get versions error:", error);
    res.status(500).json({ message: "Failed to fetch versions" });
  }
};

const restoreVersion = async (req, res) => {
  try {
    const version = await Version.findById(req.params.versionId);

    if (!version) {
      return res.status(404).json({ message: "Version not found" });
    }

    const document = await Document.findById(version.document);

    if (!document) {
      return res.status(404).json({ message: "Document not found" });
    }

    document.title = version.title;
    document.content = version.content;

    await document.save();

    await Version.create({
      document: document._id,
      title: document.title,
      content: document.content,
      editedBy: req.user._id,
    });

    res.json({
      message: "Version restored successfully",
      document,
    });
  } catch (error) {
    console.error("Restore version error:", error);
    res.status(500).json({ message: "Failed to restore version" });
  }
};

module.exports = {
  createDocument,
  getMyDocuments,
  getDocumentById,
  updateDocument,
  getDocumentVersions,
  restoreVersion,
};