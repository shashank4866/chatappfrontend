import { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import Sidebar from './Sidebar';
import ChatArea from './ChatArea';
import './index.css';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001';
const socket = io(BACKEND_URL);

function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [usernameInput, setUsernameInput] = useState('');

  const [contacts, setContacts] = useState([]);
  const [activeContact, setActiveContact] = useState(null);
  const [socketConnected, setSocketConnected] = useState(socket.connected);

  // Structure: { "bob": [msg1, msg2], "alice": [msg1] }
  const [messagesMap, setMessagesMap] = useState({});
  const [inputVal, setInputVal] = useState('');

  // Track who is typing: { "bob": true, "alice": false }
  const [typingStatus, setTypingStatus] = useState({});
  const typingTimeoutRef = useRef(null);

  // Track unread messages: { "bob": 3, "alice": 0 }
  const [unreadMap, setUnreadMap] = useState({});

  const activeContactRef = useRef(activeContact);
  useEffect(() => {
    activeContactRef.current = activeContact;
  }, [activeContact]);

  const isTypingRef = useRef(false);

  // Notification Sound
  const notificationSound = useRef(new Audio('https://assets.mixkit.co/active_storage/sfx/2358/2358-preview.mp3'));

  // --- MOBILE LOGIC ---
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [showChatOnMobile, setShowChatOnMobile] = useState(false);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // 1. Initial Login
  const handleLogin = async (e) => {
    e.preventDefault();
    if (!usernameInput.trim()) return;

    try {
      const res = await fetch(`${BACKEND_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: usernameInput })
      });
      const data = await res.json();
      setCurrentUser(data);

      // Register socket with the backend
      socket.emit('register_user', data.username);
      fetchContacts();

      // Request Notification Permission
      if (Notification.permission === 'default') {
        Notification.requestPermission();
      }
    } catch (err) {
      console.error("Login failed:", err);
    }
  };

  // 2. Fetch Contacts (Users)
  const fetchContacts = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/users`);
      const data = await res.json();
      setContacts(data.filter(u => u.username !== currentUser?.username && u.username !== usernameInput));
    } catch (err) {
      console.error("Failed to fetch users:", err);
    }
  };

  // 3. Socket Event Listeners
  useEffect(() => {
    if (!currentUser) return;

    const onConnect = () => {
      console.log("!!! SOCKET CONNECTED !!!");
      setSocketConnected(true);
      socket.emit('register_user', currentUser.username);
    };

    const onDisconnect = () => {
      console.log("!!! SOCKET DISCONNECTED !!!");
      setSocketConnected(false);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    // Initial check
    if (socket.connected) onConnect();

    // Listen for online status updates
    socket.on('online_users_update', (onlineUsernames) => {
      setContacts(prev => prev.map(c => ({
        ...c,
        isOnline: onlineUsernames.includes(c.username)
      })));
    });

    // Listen for incoming private messages
    socket.on('receive_message', (msg) => {
      setMessagesMap(prev => {
        const chatPartner = msg.sender;
        const currentMessages = prev[chatPartner] || [];
        return { ...prev, [chatPartner]: [...currentMessages, msg] };
      });

      // Show Notification / Update Unread
      const currentActive = activeContactRef.current;
      if (currentActive?.username !== msg.sender) {
        setUnreadMap(prev => ({
          ...prev,
          [msg.sender]: (prev[msg.sender] || 0) + 1
        }));

        if (Notification.permission === 'granted' && document.hidden) {
          new Notification(`New message from ${msg.sender}`, {
            body: msg.text,
            icon: '/vite.svg'
          });
        }

        notificationSound.current.play().catch(e => console.error("Sound play failed:", e));
      }
    });

    // Confirm our own sent messages reached the server
    socket.on('message_sent_confirm', (msg) => {
      setMessagesMap(prev => {
        const chatPartner = msg.receiver;
        const currentMessages = prev[chatPartner] || [];
        return { ...prev, [chatPartner]: [...currentMessages, msg] };
      });
    });

    // Listen for typing events
    socket.on('typing_start', (data) => {
      console.table({ EVENT: "RECEIVE_TYPING_START", FROM: data.sender });
      setTypingStatus(prev => ({ ...prev, [data.sender]: true }));
    });

    socket.on('typing_stop', (data) => {
      console.table({ EVENT: "RECEIVE_TYPING_STOP", FROM: data.sender });
      setTypingStatus(prev => ({ ...prev, [data.sender]: false }));
    });

    // Listen for deleted messages
    socket.on('message_deleted', (data) => {
      console.table({ EVENT: "RECEIVE_MESSAGE_DELETED", ID: data.messageId });
      setMessagesMap(prev => {
        const partner = data.sender === currentUser.username ? data.receiver : data.sender;
        const updatedMessages = (prev[partner] || []).filter(m => m.id !== data.messageId);
        return { ...prev, [partner]: updatedMessages };
      });
    });

    // Periodic contact fetch to catch new registrations
    const interval = setInterval(fetchContacts, 10000);

    return () => {
      socket.off('online_users_update');
      socket.off('receive_message');
      socket.off('message_sent_confirm');
      socket.off('typing_start');
      socket.off('typing_stop');
      socket.off('message_deleted');
      clearInterval(interval);
    };
  }, [currentUser]);

  // 4. Fetch History when clicking a contact
  useEffect(() => {
    if (activeContact && currentUser) {
      // Only fetch if we don't already have messages in memory
      if (!messagesMap[activeContact.username]) {
        fetch(`${BACKEND_URL}/messages/${currentUser.username}/${activeContact.username}`)
          .then(res => res.json())
          .then(data => {
            setMessagesMap(prev => ({ ...prev, [activeContact.username]: data }));
          })
          .catch(err => console.error("Failed to fetch history:", err));
      }
    }
  }, [activeContact, currentUser]);

  // 5. Send Message
  const sendMessage = (text) => {
    if (!activeContact) return;

    const messageData = {
      sender: currentUser.username,
      receiver: activeContact.username,
      text: text
    };

    socket.emit('private_message', messageData);
    setInputVal('');
    socket.emit('typing_stop', { sender: currentUser.username, receiver: activeContact.username });
  };

  // 6. Handle Input Change (Typing Indicator)
  const handleInputChange = (e) => {
    setInputVal(e.target.value);

    if (!activeContact) return;

    // Emit typing start ONLY if we weren't already typing
    if (!isTypingRef.current) {
      console.table({ EVENT: "EMIT_TYPING_START", TO: activeContact.username });
      isTypingRef.current = true;
      socket.emit('typing_start', { sender: currentUser.username, receiver: activeContact.username });
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    typingTimeoutRef.current = setTimeout(() => {
      console.table({ EVENT: "EMIT_TYPING_STOP", TO: activeContact.username });
      isTypingRef.current = false;
      socket.emit('typing_stop', { sender: currentUser.username, receiver: activeContact.username });
    }, 2000);
  };

  // 7. Delete Message
  const deleteMessage = (messageId) => {
    if (!activeContact) return;

    // Emit deletion to server
    socket.emit('delete_message', {
      messageId,
      sender: currentUser.username,
      receiver: activeContact.username
    });

    // Update local state immediately
    setMessagesMap(prev => {
      const updatedMessages = (prev[activeContact.username] || []).filter(m => m.id !== messageId);
      return { ...prev, [activeContact.username]: updatedMessages };
    });
  };

  const handleSelectContact = (contact) => {
    setActiveContact(contact);

    // Clear unread count
    setUnreadMap(prev => ({ ...prev, [contact.username]: 0 }));

    if (isMobile) {
      setShowChatOnMobile(true);
    }
  };

  const handleBackToSidebar = () => {
    setShowChatOnMobile(false);
  };

  // --- Render ---
  if (!currentUser) {
    return (
      <div className="login-container">
        <div className="login-panel">
          <h2>NexusChat</h2>
          <p>The Future of Secure Communication</p>
          <form onSubmit={handleLogin}>
            <input
              autoFocus
              type="text"
              placeholder="Username"
              value={usernameInput}
              onChange={e => setUsernameInput(e.target.value)}
            />
            <button type="submit">Establish Connection</button>
          </form>
        </div>
      </div>
    );
  }

  // Current active messages array
  const activeMessages = activeContact ? (messagesMap[activeContact.username] || []) : [];

  // Determine which layout class to show on mobile
  const layoutClass = isMobile
    ? (showChatOnMobile ? 'show-chat' : 'show-sidebar')
    : '';

  return (
    <div className="app-container">
      <div className={`main-layout ${layoutClass}`}>
        <Sidebar
          currentUser={currentUser}
          contacts={contacts}
          activeContact={activeContact}
          setActiveContact={handleSelectContact}
          unreadMap={unreadMap}
          typingStatus={typingStatus}
        />
        <ChatArea
          activeContact={activeContact}
          messages={activeMessages}
          sendMessage={sendMessage}
          inputVal={inputVal}
          handleInputChange={handleInputChange}
          isTyping={activeContact ? typingStatus[activeContact.username] : false}
          onBack={handleBackToSidebar}
          isMobile={isMobile}
          socketConnected={socketConnected}
          deleteMessage={deleteMessage}
        />
      </div>
    </div>
  );
}

export default App;
