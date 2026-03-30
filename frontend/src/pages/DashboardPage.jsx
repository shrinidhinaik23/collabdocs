import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";

function DashboardPage() {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState([]);
  const [title, setTitle] = useState("");
  const user = JSON.parse(localStorage.getItem("user"));

  const token = localStorage.getItem("token");

  const authHeaders = {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };

  const fetchDocuments = async () => {
    try {
      const res = await api.get("/documents", authHeaders);
      setDocuments(res.data);
    } catch (error) {
      console.error("Failed to fetch documents");
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  const createDocument = async () => {
    try {
      const res = await api.post(
        "/documents",
        { title: title || "Untitled Document" },
        authHeaders
      );
      setTitle("");
      navigate(`/editor/${res.data._id}`);
    } catch (error) {
      console.error("Failed to create document");
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  return (
    <div className="dashboard-page">
      <div className="dashboard-header">
        <div>
          <h1>CollabDocs Dashboard</h1>
          <p>Welcome, {user?.name}</p>
        </div>
        <button onClick={logout}>Logout</button>
      </div>

      <div className="create-doc-card">
        <input
          type="text"
          placeholder="Enter document title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button onClick={createDocument}>Create Document</button>
      </div>

      <div className="docs-list">
        <h2>Your Documents</h2>
        {documents.length === 0 ? (
          <p>No documents yet</p>
        ) : (
          documents.map((doc) => (
            <div
              key={doc._id}
              className="doc-card"
              onClick={() => navigate(`/editor/${doc._id}`)}
            >
              <h3>{doc.title}</h3>
              <p>Updated: {new Date(doc.updatedAt).toLocaleString()}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default DashboardPage;