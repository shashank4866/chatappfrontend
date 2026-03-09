import React, { useEffect, useRef } from 'react';

const ChatArea = ({ activeContact, messages, sendMessage, inputVal, handleInputChange, isTyping, onBack, isMobile, socketConnected, deleteMessage }) => {
    const messagesEndRef = useRef(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isTyping]);

    if (!activeContact) {
        return (
            <div className="chat-area empty">
                <div className="empty-message">
                    Select a contact to start messaging
                </div>
            </div>
        );
    }

    const handleSend = (e) => {
        e.preventDefault();
        if (inputVal.trim()) {
            sendMessage(inputVal);
        }
    };

    return (
        <div className="chat-area">
            {/* Chat Header (Active Contact) */}
            <div className="chat-header">
                {isMobile && (
                    <button className="back-button" onClick={onBack}>
                        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M19 12H5M12 19l-7-7 7-7" />
                        </svg>
                    </button>
                )}
                <div className="avatar">
                    {activeContact.username.charAt(0).toUpperCase()}
                </div>
                <div className="contact-info">
                    <h3>{activeContact.username}</h3>
                    <div className="status-row">
                        <span className={`status ${activeContact.isOnline ? 'online' : 'offline'}`}>
                            {activeContact.isOnline ? 'Online' : 'Offline'}
                        </span>
                        <span className={`socket-status ${socketConnected ? 'connected' : 'disconnected'}`}>
                            {socketConnected ? '● Connected' : '● Disconnected'}
                        </span>
                    </div>
                </div>
            </div>

            {/* Message History */}
            <div className="chat-messages">
                {messages.map((msg, idx) => {
                    const isMine = msg.sender !== activeContact.username;
                    return (
                        <div key={idx} className={`message-wrapper ${isMine ? 'mine' : 'theirs'}`}>
                            <div className="message bubble">
                                <p>{msg.text}</p>
                                <div className="message-footer">
                                    <span className="time">
                                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                    {isMine && (
                                        <button
                                            className="delete-btn"
                                            onClick={() => deleteMessage(msg.id)}
                                            title="Delete message"
                                        >
                                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <polyline points="3 6 5 6 21 6"></polyline>
                                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                            </svg>
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}

                {/* Typing Indicator */}
                {isTyping && (
                    <div className="message-wrapper theirs typing-indicator-wrapper">
                        <div className="message bubble typing-bubble">
                            <div className="typing-dot"></div>
                            <div className="typing-dot"></div>
                            <div className="typing-dot"></div>
                        </div>
                    </div>
                )}

                <div ref={messagesEndRef} />
            </div>

            {/* Chat Input */}
            <form className="chat-input" onSubmit={handleSend}>
                <input
                    type="text"
                    placeholder="Type a message"
                    value={inputVal}
                    onChange={handleInputChange}
                />
                <button type="submit">
                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M2.01 21L23 12L2.01 3L2 10L17 12L2 14L2.01 21Z" fill="currentColor" />
                    </svg>
                </button>
            </form>
        </div>
    );
};

export default ChatArea;
