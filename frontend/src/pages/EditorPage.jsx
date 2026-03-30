import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api/axios";
import socket from "../socket";

function EditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState("Saved");
  const [typingMessage, setTypingMessage] = useState("");
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [activityMessage, setActivityMessage] = useState("");
  const [versions, setVersions] = useState([]);
  const [showVersions, setShowVersions] = useState(false);

  const token = localStorage.getItem("token");
  const user = JSON.parse(localStorage.getItem("user"));

  const typingTimeoutRef = useRef(null);
  const saveTimeoutRef = useRef(null);
  const skipBroadcastRef = useRef(false);

  const authHeaders = {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };

  const fetchDocument = async () => {
    try {
      const res = await api.get(`/documents/${id}`, authHeaders);
      setTitle(res.data.title);
      setContent(res.data.content || "");
    } catch (error) {
      console.error("Failed to load document", error);
    }
  };

  const fetchVersions = async () => {
    try {
      const res = await api.get(`/documents/${id}/versions`, authHeaders);
      setVersions(res.data);
    } catch (error) {
      console.error("Failed to load versions", error);
    }
  };

  useEffect(() => {
    fetchDocument();
    fetchVersions();
  }, [id]);

  useEffect(() => {
    if (!user?.name) return;

    socket.emit("join_document", {
      documentId: id,
      username: user.name,
    });

    socket.on("receive_document_change", (data) => {
      skipBroadcastRef.current = true;
      setTitle(data.title ?? "");
      setContent(data.content ?? "");
      setStatus("Synced");
    });

    socket.on("show_typing", (message) => {
      setTypingMessage(message);
    });

    socket.on("presence_update", (data) => {
      setOnlineUsers(data.users || []);
    });

    socket.on("user_joined", (data) => {
      setActivityMessage(data.message);
      setTimeout(() => setActivityMessage(""), 2000);
    });

    socket.on("user_left", (data) => {
      setActivityMessage(data.message);
      setTimeout(() => setActivityMessage(""), 2000);
    });

    return () => {
      socket.off("receive_document_change");
      socket.off("show_typing");
      socket.off("presence_update");
      socket.off("user_joined");
      socket.off("user_left");
    };
  }, [id, user?.name]);

  const saveDocumentToBackend = async (nextTitle, nextContent) => {
    try {
      setStatus("Saving...");
      await api.put(
        `/documents/${id}`,
        {
          title: nextTitle,
          content: nextContent,
        },
        authHeaders
      );
      setStatus("Saved");
      fetchVersions();
    } catch (error) {
      console.error("Save failed:", error.response?.data || error.message);
      setStatus("Save failed");
    }
  };

  const debouncedSave = (nextTitle, nextContent) => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      saveDocumentToBackend(nextTitle, nextContent);
    }, 700);
  };

  const triggerTyping = () => {
    socket.emit("typing", {
      documentId: id,
      username: user?.name || "User",
    });

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("stop_typing", { documentId: id });
    }, 1000);
  };

  const broadcastChange = (nextTitle, nextContent) => {
    if (skipBroadcastRef.current) {
      skipBroadcastRef.current = false;
      return;
    }

    socket.emit("document_change", {
      documentId: id,
      title: nextTitle,
      content: nextContent,
    });
  };

  const handleTitleChange = (e) => {
    const nextTitle = e.target.value;
    setTitle(nextTitle);
    setStatus("Editing...");
    triggerTyping();
    broadcastChange(nextTitle, content);
    debouncedSave(nextTitle, content);
  };

  const handleContentChange = (e) => {
    const nextContent = e.target.value;
    setContent(nextContent);
    setStatus("Editing...");
    triggerTyping();
    broadcastChange(title, nextContent);
    debouncedSave(title, nextContent);
  };

  const restoreVersion = async (versionId) => {
    try {
      await api.post(`/documents/${id}/restore/${versionId}`, {}, authHeaders);
      await fetchDocument();
      await fetchVersions();
      setStatus("Version restored");
    } catch (error) {
      console.error("Restore failed", error);
    }
  };

  return (
    <div className="editor-page">
      <div className="editor-topbar">
        <button onClick={() => navigate("/dashboard")}>Back</button>
        <div className="editor-topbar-right">
          <span>{status}</span>
          <span>{onlineUsers.length} online</span>
          <button onClick={() => setShowVersions(!showVersions)}>
            {showVersions ? "Hide Versions" : "Show Versions"}
          </button>
        </div>
      </div>

      <div className="editor-meta">
        <div className="presence-box">
          <strong>Online users:</strong>{" "}
          {onlineUsers.length > 0 ? onlineUsers.join(", ") : "Just you"}
        </div>
        <div className="typing-box">
          {typingMessage || activityMessage || "No live activity"}
        </div>
      </div>

      {showVersions && (
        <div className="versions-panel">
          <h3>Version History</h3>
          {versions.length === 0 ? (
            <p>No versions available</p>
          ) : (
            versions.map((version) => (
              <div key={version._id} className="version-card">
                <div>
                  <strong>{version.title || "Untitled"}</strong>
                  <p>
                    {new Date(version.createdAt).toLocaleString()} by{" "}
                    {version.editedBy?.name || "Unknown"}
                  </p>
                </div>
                <button onClick={() => restoreVersion(version._id)}>
                  Restore
                </button>
              </div>
            ))
          )}
        </div>
      )}

      <input
        className="editor-title"
        value={title}
        onChange={handleTitleChange}
        placeholder="Document title"
      />

      <textarea
        className="editor-body"
        value={content}
        onChange={handleContentChange}
        placeholder="Start writing..."
      />
    </div>
  );
}

export default EditorPage;