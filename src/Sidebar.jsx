import React from 'react';

const Sidebar = ({ currentUser, contacts, activeContact, setActiveContact, unreadMap, typingStatus }) => {
    return (
        <div className="sidebar">
            {/* Sidebar Header (Current User Profile) */}
            <div className="sidebar-header">
                <div className="avatar">
                    {currentUser ? currentUser.username.charAt(0).toUpperCase() : '?'}
                </div>
                <h3>{currentUser?.username}</h3>
            </div>

            {/* Search Bar */}
            <div className="search-bar">
                <input type="text" placeholder="Search or start new chat" />
            </div>

            {/* Contact List */}
            <div className="contact-list">
                {contacts.map((contact) => (
                    <div
                        key={contact.id}
                        className={`contact-item ${activeContact?.id === contact.id ? 'active' : ''}`}
                        onClick={() => setActiveContact(contact)}
                    >
                        <div className="avatar">
                            {contact.username.charAt(0).toUpperCase()}
                        </div>
                        <div className="contact-info">
                            <h4>{contact.username}</h4>
                            {typingStatus[contact.username] ? (
                                <span className="status typing-text">Typing...</span>
                            ) : (
                                <span className={`status ${contact.isOnline ? 'online' : 'offline'}`}>
                                    {contact.isOnline ? 'Online' : 'Offline'}
                                </span>
                            )}
                        </div>
                        {unreadMap[contact.username] > 0 && (
                            <div className="unread-badge">
                                {unreadMap[contact.username]}
                            </div>
                        )}
                    </div>
                ))}
                {contacts.length === 0 && (
                    <div className="no-contacts">No other users registered yet.</div>
                )}
            </div>
        </div>
    );
};

export default Sidebar;
