import { postChecker } from "./createPost.js";


// ✅ Chat Modal Factory
export function makeChatModal(originEl) {
  const overlay = document.createElement("div");
  overlay.className = "chat-modal-overlay";
  if (originEl) {
    const rect = originEl.getBoundingClientRect();
    overlay.style.setProperty("--origin-x", `${rect.left + rect.width / 2}px`);
    overlay.style.setProperty("--origin-y", `${rect.top + rect.height / 2}px`);
  }

  const dialog = document.createElement("div");
  dialog.className = "chat-modal";
  overlay.appendChild(dialog);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "close-btn";
  closeBtn.textContent = "✖";
  dialog.appendChild(closeBtn);

  const chatHeader = document.createElement("div");
  chatHeader.className = "chat-header";

  const chatWith = document.createElement("div");
  chatWith.className = "chat-with";
  chatWith.textContent = "Select a user to chat";

  const chatMeta = document.createElement("div");
  chatMeta.className = "muted-sm";
  chatMeta.textContent = "";

  chatHeader.append(chatWith, chatMeta);

  const chatMessages = document.createElement("div");
  chatMessages.className = "chat-messages";

  const chatForm = document.createElement("form");
  chatForm.className = "chat-form";

  const inputContainer = document.createElement("div");

  const chatInput = document.createElement("input");
  chatInput.type = "text";
  chatInput.className = "chat-input";
  chatInput.placeholder = "Type a message...";
  chatInput.autocomplete = "off";

  const chatSend = document.createElement("button");
  chatSend.type = "submit";
  chatSend.className = "btn";
  chatSend.textContent = "Send";

  const chatStatus = document.createElement("div");
  chatStatus.className = "chat-status muted-sm";
  chatStatus.textContent = "";

  inputContainer.append(chatInput, chatSend);
  chatForm.append(inputContainer, chatStatus);
  dialog.append(chatHeader, chatMessages, chatForm);

  function close() {
    if (overlay.classList.contains("is-closing")) return;
    overlay.classList.add("is-closing");
    const dialog = overlay.querySelector(".chat-modal");
    if (dialog) {
      dialog.addEventListener(
        "animationend",
        () => {
          overlay.remove();
          window.removeEventListener("keydown", onKey);
        },
        { once: true }
      );
    } else {
      overlay.remove();
      window.removeEventListener("keydown", onKey);
    }
  }

  function onKey(e) {
    if (e.key === "Escape") close();
  }

  closeBtn.addEventListener("click", close);

  return {
    overlay,
    chatWith,
    chatMeta,
    chatMessages,
    chatInput,
    chatSend,
    chatForm,
    chatStatus,
    open() {
      window.addEventListener("keydown", onKey);
    },
    close,
  };
}

// ✅ Append message to modal
export function appendMessageToModal(m, modal, myUserId) {
  const row = document.createElement("div");
  const isMine = String(m.senderId) === String(myUserId);
  row.className = "chat-row " + (isMine ? "out" : "in");

  const bubble = document.createElement("div");
  bubble.className = "chat-bubble " + (isMine ? "out" : "in");
  bubble.textContent = m.text;

  row.appendChild(bubble);
  modal.chatMessages.appendChild(row);
  modal.chatMessages.scrollTop = modal.chatMessages.scrollHeight;
}

// ✅ Open chat modal and load messages
export async function openChat(u, state, makeChatModal, originEl, isOnline) {
  const { myUserId, activeChatUser, activeChatId } = state;

  try {
    const res = await fetch(`/api/chat?userId=${encodeURIComponent(u.id)}`);
    const data = await res.json();

    if (!res.ok || !data.ok) {
      if (data.message) {
        alert(data.message);
      }
      return;
    }

    // Create and open chat modal after server confirms availability
    const modal = makeChatModal(originEl);
    document.body.appendChild(modal.overlay);

    state.activeChatUser = u;
    state.activeModal = modal;
    state.isActiveUserOnline = isOnline !== false;
    modal.chatWith.textContent = `Chat with ${u.nickname}`;
    modal.chatStatus.textContent = "";
    modal.chatMessages.innerHTML = "";
    state.activeChatId = null;

    // Step 1: Remove unread dot immediately
    const btn = document.querySelector(`[data-user-id="${u.id}"]`);
    const dot = btn?.querySelector(".dot");
    if (dot) dot.style.display = "none";

    function setChatAvailability(online) {
      state.isActiveUserOnline = online;
      modal.chatInput.disabled = !online;
      modal.chatSend.disabled = !online;
      if (!online) {
        modal.chatStatus.textContent = "User is offline";
        modal.chatStatus.dataset.offline = "1";
      } else if (modal.chatStatus.dataset.offline === "1") {
        modal.chatStatus.textContent = "";
        delete modal.chatStatus.dataset.offline;
      }
    }

    modal.setAvailability = setChatAvailability;

    state.activeChatId = data.chatId;
    modal.chatMeta.textContent = "";
    modal.chatStatus.textContent = "";

    // Step 2: Mark messages as read in backend
    fetch("/api/chat/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: data.chatId }),
    });

    // Append messages
    (data.messages || []).forEach((m) =>
      appendMessageToModal(m, modal, myUserId)
    );
    modal.chatMessages.scrollTop = modal.chatMessages.scrollHeight;

    setChatAvailability(state.isActiveUserOnline);

    // Update chat form to use modal's input/send
    const handleSubmit = async (e) => {
      e.preventDefault();

      const text = modal.chatInput.value.trim();
      if (!text) return;
      if (!postChecker(text)) {
        modal.chatStatus.textContent = "Invalid message content";
        return;
      }
      if (!state.isActiveUserOnline) {
        modal.chatStatus.textContent = "User is offline";
        return;
      }

      if (!state.activeChatUser) {
        modal.chatStatus.textContent = "Select a user first";
        return;
      }

      modal.chatSend.disabled = true;
      modal.chatStatus.textContent = "Sending...";

      try {
        const res = await fetch("/api/chat/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ toUserId: state.activeChatUser.id, text }),
        });

        const data = await res.json();
        if (!res.ok || !data.ok) {
          modal.chatStatus.textContent = data.message || "Could not send";
          return;
        }

        modal.chatInput.value = "";
        modal.chatStatus.textContent = "";
        // ✅ Message will come via WebSocket
      } catch {
        modal.chatStatus.textContent = "Network error";
      } finally {
        modal.chatSend.disabled = false;
      }
    };

    // Remove any previous listeners and add new one
    modal.chatForm.removeEventListener("submit", handleSubmit);
    modal.chatForm.addEventListener("submit", handleSubmit);

    modal.open();
  } catch {
    modal.chatStatus.textContent = "Server error while opening chat";
  }
}
