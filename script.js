// Enhanced Chat Application with Modern Features
class ChatNova {
  constructor() {
    this.socket = null;
    this.chatSessions = this.loadChatHistory();
    this.currentSessionId = null;
    this.isStreaming = false;
    this.theme = this.getStoredTheme();
    this.init();
  }

  init() {
    this.setupTheme();
    this.connectWebSocket();
    this.setupEventListeners();
    this.updateChatHistoryUI();
    this.createInitialSession();
    this.setupKeyboardShortcuts();
  }

  // Theme Management
  getStoredTheme() {
    return localStorage.getItem('chatnova-theme') || 'dark';
  }

  setupTheme() {
    document.documentElement.className = this.theme;
    this.updateThemeIcon();
  }

  toggleTheme() {
    this.theme = this.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('chatnova-theme', this.theme);
    document.documentElement.className = this.theme;
    this.updateThemeIcon();
    this.showNotification(`Switched to ${this.theme} theme`);
  }

  updateThemeIcon() {
    const themeIcon = document.querySelector('.theme-icon');
    if (themeIcon) {
      themeIcon.textContent = this.theme === 'dark' ? '☀️' : '🌙';
    }
  }

  // WebSocket Connection
  connectWebSocket() {
    try {
      this.socket = new WebSocket("ws://localhost:8080/chat");

      this.socket.onopen = () => {
        console.log("✅ WebSocket connection established.");
        this.showNotification("Connected to server");
      };

      this.socket.onmessage = (event) => {
        this.handleWebSocketMessage(event);
      };

      this.socket.onerror = (error) => {
        console.error("❌ WebSocket Error: ", error);
        this.showNotification("Connection error", "error");
      };

      this.socket.onclose = () => {
        console.log("WebSocket connection closed. Attempting to reconnect...");
        setTimeout(() => this.connectWebSocket(), 3000);
      };

    } catch (error) {
      console.error("Failed to connect to WebSocket:", error);
      this.showNotification("Failed to connect to server", "error");
    }
  }

  handleWebSocketMessage(event) {
    console.log("📨 Received WebSocket Message: ", event.data);
    
    this.removeLoadingMessage();

    try {
      const data = JSON.parse(event.data);

      if (this.isSentimentReport(data)) {
        this.handleSentimentReport(data);
      } else if (data.candidates) {
        this.handleGeminiResponse(data);
      } else if (data.plans) {
        this.handlePlansResponse(data);
      } else if (data.error) {
        this.displayMessage(`❌ ${data.error}`, "bot-message error");
      } else {
        this.displayMessage(event.data, "bot-message");
      }
    } catch (error) {
      console.error("❌ Error parsing WebSocket response:", error);
      this.displayMessage(event.data, "bot-message");
    }

    this.setStreamingState(false);
  }

  isSentimentReport(data) {
    return data.Positive !== undefined && 
           data.Negative !== undefined && 
           data.Neutral !== undefined;
  }

  handleSentimentReport(data) {
    this.displayMessage("📊 Sentiment Analysis Complete", "bot-message");
    this.showSentimentChart(data);
  }

  handleGeminiResponse(data) {
    const aiResponse = data.candidates[0].content.parts[0].text;
    this.displayMessage(aiResponse, "bot-message");
  }

  handlePlansResponse(data) {
    let formattedResponse = `<div class="plans-container">
      <div class="plans-header">📋 <strong>Available Plans</strong></div>
      <div class="plans-grid">`;

    data.plans.forEach((plan) => {
      formattedResponse += `
        <div class="plan-card">
          <div class="plan-name">${plan.name || 'Plan'}</div>
          <div class="plan-details">${plan.details || 'No details available'}</div>
        </div>`;
    });

    formattedResponse += `</div></div>`;
    this.displayMessage(formattedResponse, "bot-message");
  }

  // Event Listeners
  setupEventListeners() {
    // Send message on Enter
    const userInput = document.getElementById("user-input");
    if (userInput) {
      userInput.addEventListener("keypress", (e) => this.handleKeyPress(e));
      userInput.addEventListener("input", () => this.autoResizeInput());
    }

    // Send button
    const sendBtn = document.getElementById("send-btn");
    if (sendBtn) {
      sendBtn.addEventListener("click", () => this.sendMessage());
    }

    // Mic button (placeholder)
    const micBtn = document.querySelector(".mic-btn");
    if (micBtn) {
      micBtn.addEventListener("click", () => this.handleVoiceInput());
    }

    // Theme toggle
    document.addEventListener("click", (e) => {
      if (e.target.closest(".theme-toggle")) {
        this.toggleTheme();
      }
    });
  }

  setupKeyboardShortcuts() {
    document.addEventListener("keydown", (e) => {
      // Ctrl/Cmd + Enter to send
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        this.sendMessage();
      }
      
      // Ctrl/Cmd + N for new chat
      if ((e.ctrlKey || e.metaKey) && e.key === "n") {
        e.preventDefault();
        this.startNewChat();
      }
      
      // Escape to stop streaming
      if (e.key === "Escape" && this.isStreaming) {
        this.stopStreaming();
      }
    });
  }

  handleKeyPress(event) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  autoResizeInput() {
    const input = document.getElementById("user-input");
    if (input) {
      input.style.height = "auto";
      input.style.height = Math.min(input.scrollHeight, 120) + "px";
    }
  }

  // Message Handling
  sendMessage() {
    const userInput = document.getElementById("user-input");
    const message = userInput.value.trim();
    
    if (!message || this.isStreaming) return;

    // Display user message
    this.displayMessage(message, "user-message");
    userInput.value = "";
    userInput.style.height = "auto";

    // Add to current session
    this.addMessageToSession(message, "user");

    // Show loading state
    this.showLoadingMessage();
    this.setStreamingState(true);

    // Send via WebSocket
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(message);
    } else {
      this.showNotification("Not connected to server", "error");
      this.removeLoadingMessage();
      this.setStreamingState(false);
    }
  }

  displayMessage(message, className) {
    const chatBox = document.getElementById("chat-box");
    const messageDiv = document.createElement("div");
    messageDiv.classList.add("message", className);

    // Enhanced message processing
    if (typeof message === "string" && this.isProductListing(message)) {
      messageDiv.innerHTML = this.formatProductListing(message);
    } else {
      messageDiv.innerHTML = this.processMessage(message);
    }

    // Add timestamp
    const timestamp = document.createElement("div");
    timestamp.className = "message-timestamp";
    timestamp.textContent = this.getCurrentTime();
    messageDiv.appendChild(timestamp);

    chatBox.appendChild(messageDiv);
    this.scrollToBottom();

    // Add to session if it's a bot message
    if (className.includes("bot-message")) {
      this.addMessageToSession(message, "assistant");
    }

    // Animation
    messageDiv.style.opacity = "0";
    messageDiv.style.transform = "translateY(20px)";
    requestAnimationFrame(() => {
      messageDiv.style.transition = "all 0.3s ease";
      messageDiv.style.opacity = "1";
      messageDiv.style.transform = "translateY(0)";
    });
  }

  isProductListing(message) {
    return typeof message === "string" && 
           message.toLowerCase().includes("here are some") &&
           message.includes("||");
  }

  formatProductListing(message) {
    const [header, productText] = message.split(":");
    const products = productText.split("||").filter(item => item.trim());

    let formattedResponse = `<div class="products-container">
      <div class="products-header">🛍️ <strong>${header.trim()}</strong></div>
      <div class="products-grid">`;

    products.forEach((product) => {
      const productParts = product.split(" (₹");
      const name = productParts[0].trim();
      const price = productParts[1] ? `₹${productParts[1].replace(")", "")}` : "";

      formattedResponse += `
        <div class="product-card">
          <div class="product-name">${name}</div>
          <div class="product-price">${price}</div>
        </div>`;
    });

    formattedResponse += `</div></div>`;
    return formattedResponse;
  }

  processMessage(message) {
    if (typeof message === "string") {
      // Basic markdown-like processing
      return message
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/`(.*?)`/g, '<code>$1</code>')
        .replace(/\n/g, '<br>');
    }
    return message;
  }

  showLoadingMessage() {
    const chatBox = document.getElementById("chat-box");
    const loadingDiv = document.createElement("div");
    loadingDiv.id = "loading-message";
    loadingDiv.classList.add("message", "bot-message", "loading");
    loadingDiv.innerHTML = `
      <div class="loading-dots">
        <span>AI is thinking</span>
        <div class="dots">
          <span></span><span></span><span></span>
        </div>
      </div>`;

    chatBox.appendChild(loadingDiv);
    this.scrollToBottom();
  }

  removeLoadingMessage() {
    const loadingDiv = document.getElementById("loading-message");
    if (loadingDiv) {
      loadingDiv.style.opacity = "0";
      setTimeout(() => loadingDiv.remove(), 300);
    }
  }

  setStreamingState(streaming) {
    this.isStreaming = streaming;
    const sendBtn = document.getElementById("send-btn");
    const userInput = document.getElementById("user-input");
    
    if (sendBtn) {
      sendBtn.textContent = streaming ? "⏹️" : "➤";
      sendBtn.style.background = streaming ? "#ef4444" : "";
    }
    
    if (userInput) {
      userInput.disabled = streaming;
    }
  }

  stopStreaming() {
    if (this.socket) {
      this.socket.send("STOP");
    }
    this.setStreamingState(false);
    this.removeLoadingMessage();
    this.showNotification("Stopped generation");
  }

  // Chart Functionality
  showSentimentChart(reportData) {
    console.log("📊 Creating sentiment chart with:", reportData);

    const chartContainer = document.createElement("div");
    chartContainer.classList.add("chart-container");
    chartContainer.innerHTML = `
      <div class="chart-header">
        <strong>📊 Sentiment Analysis Report</strong>
      </div>
      <canvas id="sentimentChart-${Date.now()}"></canvas>
    `;

    const chatBox = document.getElementById("chat-box");
    chatBox.appendChild(chartContainer);
    this.scrollToBottom();

    // Create chart with Chart.js
    const canvas = chartContainer.querySelector("canvas");
    const ctx = canvas.getContext("2d");

    new Chart(ctx, {
      type: "doughnut",
      data: {
        labels: ["Positive", "Negative", "Neutral"],
        datasets: [{
          data: [
            reportData.Positive || 0,
            reportData.Negative || 0,
            reportData.Neutral || 0,
          ],
          backgroundColor: [
            "#10b981",
            "#ef4444", 
            "#f59e0b"
          ],
          borderWidth: 2,
          borderColor: "var(--border-color)"
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom",
            labels: {
              padding: 20,
              usePointStyle: true,
              font: {
                size: 12
              }
            }
          }
        }
      },
    });
  }

  // Session Management
  loadChatHistory() {
    const stored = localStorage.getItem("chatnova-sessions");
    return stored ? JSON.parse(stored) : [];
  }

  saveChatHistory() {
    localStorage.setItem("chatnova-sessions", JSON.stringify(this.chatSessions));
  }

  createInitialSession() {
    if (this.chatSessions.length === 0) {
      this.startNewChat();
    } else {
      this.currentSessionId = this.chatSessions[0].id;
      this.loadChatSession(0);
    }
  }

  startNewChat() {
    const newSession = {
      id: this.generateId(),
      title: "New Chat",
      messages: [],
      createdAt: new Date().toISOString()
    };

    this.chatSessions.unshift(newSession);
    this.currentSessionId = newSession.id;
    this.clearChatBox();
    this.updateChatHistoryUI();
    this.saveChatHistory();
    this.showNotification("New chat started");
  }

  loadChatSession(index) {
    const session = this.chatSessions[index];
    if (!session) return;

    this.currentSessionId = session.id;
    this.clearChatBox();

    // Load all messages from the session
    session.messages.forEach(msg => {
      const className = msg.role === "user" ? "user-message" : "bot-message";
      this.displayMessage(msg.content, className);
    });

    this.updateChatHistoryUI();
  }

  addMessageToSession(content, role) {
    const session = this.chatSessions.find(s => s.id === this.currentSessionId);
    if (session) {
      session.messages.push({
        id: this.generateId(),
        role: role,
        content: content,
        timestamp: new Date().toISOString()
      });

      // Update session title with first user message
      if (role === "user" && session.messages.length <= 2) {
        session.title = content.substring(0, 30) + (content.length > 30 ? "..." : "");
      }

      this.saveChatHistory();
      this.updateChatHistoryUI();
    }
  }

  deleteChatSession(index) {
    if (this.chatSessions.length <= 1) {
      this.showNotification("Cannot delete the last chat session", "warning");
      return;
    }

    const sessionToDelete = this.chatSessions[index];
    this.chatSessions.splice(index, 1);

    // If we deleted the current session, switch to the first available
    if (sessionToDelete.id === this.currentSessionId) {
      this.currentSessionId = this.chatSessions[0].id;
      this.loadChatSession(0);
    }

    this.saveChatHistory();
    this.updateChatHistoryUI();
    this.showNotification("Chat session deleted");
  }

  updateChatHistoryUI() {
    const historyList = document.getElementById("chat-history");
    if (!historyList) return;

    historyList.innerHTML = "";

    this.chatSessions.forEach((session, index) => {
      const listItem = document.createElement("li");
      listItem.className = session.id === this.currentSessionId ? "active" : "";
      
      listItem.innerHTML = `
        <div class="session-info">
          <div class="session-title">${session.title}</div>
          <div class="session-meta">${this.formatDate(session.createdAt)}</div>
        </div>
        <button class="delete-session" onclick="event.stopPropagation(); chatNova.deleteChatSession(${index})">
          🗑️
        </button>
      `;

      listItem.onclick = () => this.loadChatSession(index);
      historyList.appendChild(listItem);
    });
  }

  // Utility Functions
  generateId() {
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  }

  getCurrentTime() {
    return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) return "Today";
    if (diffDays === 2) return "Yesterday";
    if (diffDays <= 7) return `${diffDays - 1} days ago`;
    return date.toLocaleDateString();
  }

  clearChatBox() {
    const chatBox = document.getElementById("chat-box");
    if (chatBox) {
      chatBox.innerHTML = "";
    }
  }

  scrollToBottom() {
    const chatBox = document.getElementById("chat-box");
    if (chatBox) {
      chatBox.scrollTo({
        top: chatBox.scrollHeight,
        behavior: "smooth"
      });
    }
  }

  // Notification System
  showNotification(message, type = "info") {
    const notification = document.createElement("div");
    notification.className = `notification ${type}`;
    notification.innerHTML = `
      <div class="notification-content">
        <span class="notification-icon">${this.getNotificationIcon(type)}</span>
        <span class="notification-text">${message}</span>
      </div>
    `;

    document.body.appendChild(notification);

    // Animate in
    requestAnimationFrame(() => {
      notification.classList.add("show");
    });

    // Auto remove
    setTimeout(() => {
      notification.classList.remove("show");
      setTimeout(() => notification.remove(), 300);
    }, 3000);
  }

  getNotificationIcon(type) {
    const icons = {
      info: "ℹ️",
      success: "✅",
      warning: "⚠️",
      error: "❌"
    };
    return icons[type] || icons.info;
  }

  // Voice Input (Placeholder)
  handleVoiceInput() {
    if ("webkitSpeechRecognition" in window || "SpeechRecognition" in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognition();

      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = "en-US";

      recognition.onstart = () => {
        this.showNotification("Listening... Speak now", "info");
        document.querySelector(".mic-btn").style.background = "#ef4444";
      };

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        document.getElementById("user-input").value = transcript;
        this.showNotification("Voice input captured", "success");
      };

      recognition.onerror = (event) => {
        console.error("Speech recognition error:", event.error);
        this.showNotification("Voice input failed", "error");
      };

      recognition.onend = () => {
        document.querySelector(".mic-btn").style.background = "";
      };

      recognition.start();
    } else {
      this.showNotification("Voice input not supported in this browser", "warning");
    }
  }

  // Export functionality
  exportChat() {
    const session = this.chatSessions.find(s => s.id === this.currentSessionId);
    if (!session || session.messages.length === 0) {
      this.showNotification("No messages to export", "warning");
      return;
    }

    const exportData = {
      title: session.title,
      createdAt: session.createdAt,
      messages: session.messages.map(msg => ({
        role: msg.role,
        content: msg.content,
        timestamp: msg.timestamp
      }))
    };

    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: "application/json" });
    
    const link = document.createElement("a");
    link.href = URL.createObjectURL(dataBlob);
    link.download = `chatnova-${session.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}-${new Date().toISOString().split('T')[0]}.json`;
    link.click();

    this.showNotification("Chat exported successfully", "success");
  }

  // Copy message functionality
  copyMessage(messageElement) {
    const messageText = messageElement.querySelector(".message-content")?.textContent || 
                       messageElement.textContent;
    
    navigator.clipboard.writeText(messageText).then(() => {
      this.showNotification("Message copied to clipboard", "success");
    }).catch(() => {
      this.showNotification("Failed to copy message", "error");
    });
  }
}

// Global functions for backward compatibility
function handleKeyPress(event) {
  return window.chatNova.handleKeyPress(event);
}

function sendMessage() {
  return window.chatNova.sendMessage();
}

function startNewChat() {
  return window.chatNova.startNewChat();
}

// Initialize the application
document.addEventListener("DOMContentLoaded", () => {
  window.chatNova = new ChatNova();
  
  // Add theme toggle button to sidebar if it doesn't exist
  const sidebar = document.querySelector(".sidebar");
  if (sidebar && !sidebar.querySelector(".theme-toggle")) {
    const themeToggle = document.createElement("button");
    themeToggle.className = "theme-toggle";
    themeToggle.innerHTML = `
      <span class="theme-icon">🌙</span>
      <span>Toggle Theme</span>
    `;
    sidebar.appendChild(themeToggle);
  }

  // Add export button
  const chatHeader = document.querySelector(".chat-header");
  if (chatHeader && !chatHeader.querySelector(".export-btn")) {
    const exportBtn = document.createElement("button");
    exportBtn.className = "export-btn";
    exportBtn.innerHTML = "📥 Export";
    exportBtn.onclick = () => window.chatNova.exportChat();
    chatHeader.appendChild(exportBtn);
  }
});

// Handle page visibility change to manage connections
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    // Page is hidden, could pause some operations
    console.log("Page hidden");
  } else {
    // Page is visible, ensure connection is alive
    console.log("Page visible");
    if (window.chatNova && (!window.chatNova.socket || window.chatNova.socket.readyState !== WebSocket.OPEN)) {
      window.chatNova.connectWebSocket();
    }
  }
});