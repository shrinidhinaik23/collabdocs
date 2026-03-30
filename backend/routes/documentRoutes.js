const express = require("express");
const {
  createDocument,
  getMyDocuments,
  getDocumentById,
  updateDocument,
  getDocumentVersions,
  restoreVersion,
} = require("../controllers/documentController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.post("/", createDocument);
router.get("/", getMyDocuments);
router.get("/:id", getDocumentById);
router.put("/:id", updateDocument);

router.get("/:id/versions", getDocumentVersions);
router.post("/:id/restore/:versionId", restoreVersion);

module.exports = router;