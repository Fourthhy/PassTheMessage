import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../components/AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { doc, getDoc, collection, addDoc, query, orderBy, onSnapshot, serverTimestamp, where } from 'firebase/firestore';
import { Send, MessageSquare, Shield, User as UserIcon, ArrowLeft, Users } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '../lib/utils';
import toast from 'react-hot-toast';

interface Message {
  id: string;
  text: string;
  createdAt: any;
  senderStatus: 'anonymous' | 'host';
  sessionId: string;
}

interface ChannelData {
  channelName: string;
  hostUserId: string;
}

export default function Channel() {
  const { channelId } = useParams<{ channelId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [channel, setChannel] = useState<ChannelData | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Generate a unique session ID for anonymous users on page load
  const [sessionId] = useState(() => crypto.randomUUID());
  
  // For host view: keep track of selected session to reply to
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const previousMessageCount = useRef<number>(0);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const isHost = user && channel && user.uid === channel.hostUserId;

  useEffect(() => {
    if (!channelId) return;

    const fetchChannel = async () => {
      try {
        const docRef = doc(db, 'channels', channelId);
        const docSnap = await getDoc(docRef);
        
        if (docSnap.exists()) {
          setChannel(docSnap.data() as ChannelData);
        } else {
          setError('Channel not found');
        }
      } catch (err) {
        console.error(err);
        setError('Failed to load channel');
      } finally {
        setLoading(false);
      }
    };

    fetchChannel();
  }, [channelId]);

  useEffect(() => {
    if (!channelId || !channel) return;

    let q;
    if (isHost) {
      // Host sees all messages
      q = query(
        collection(db, 'channels', channelId, 'messages'),
        orderBy('createdAt', 'asc')
      );
    } else {
      // Anonymous user only sees messages for their current session
      q = query(
        collection(db, 'channels', channelId, 'messages'),
        where('sessionId', '==', sessionId),
        orderBy('createdAt', 'asc')
      );
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs: Message[] = [];
      snapshot.forEach((doc) => {
        msgs.push({ id: doc.id, ...doc.data() } as Message);
      });
      
      // Check for new messages to notify the host
      if (isHost && previousMessageCount.current > 0 && msgs.length > previousMessageCount.current) {
        const newMsgs = msgs.slice(previousMessageCount.current);
        const hasNewAnonymousMessage = newMsgs.some(m => m.senderStatus === 'anonymous');
        if (hasNewAnonymousMessage) {
          toast.success('New inquiry received!');
        }
      }
      
      previousMessageCount.current = msgs.length;
      setMessages(msgs);
      
      // Scroll to bottom on new message
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `channels/${channelId}/messages`);
    });

    return () => unsubscribe();
  }, [channelId, channel, isHost, sessionId]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !channelId) return;
    
    if (isHost && !selectedSessionId) {
      toast.error('Please select a conversation to reply to.');
      return;
    }

    setIsSending(true);
    try {
      await addDoc(collection(db, 'channels', channelId, 'messages'), {
        text: newMessage.trim(),
        createdAt: serverTimestamp(),
        senderStatus: isHost ? 'host' : 'anonymous',
        sessionId: isHost ? selectedSessionId : sessionId
      });
      setNewMessage('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `channels/${channelId}/messages`);
    } finally {
      setIsSending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error || !channel) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-4">
        <MessageSquare className="w-16 h-16 text-gray-300 mb-4" />
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Oops!</h2>
        <p className="text-gray-600 mb-6">{error || 'Channel not found'}</p>
        <button
          onClick={() => navigate('/')}
          className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Go Home
        </button>
      </div>
    );
  }

  // Group messages by session for the host view
  const sessions = Array.from(new Set(messages.map(m => m.sessionId)));
  const displayMessages = isHost && selectedSessionId 
    ? messages.filter(m => m.sessionId === selectedSessionId)
    : messages;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button 
              onClick={() => navigate(isHost ? '/dashboard' : '/')}
              className="p-2 -ml-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-colors"
              title="Go Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex items-center space-x-3">
              <div className="bg-blue-100 p-2 rounded-lg hidden sm:block">
                <MessageSquare className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-gray-900 leading-tight">{channel.channelName}</h1>
                <p className="text-xs text-gray-500">
                  {isHost ? 'You are hosting this channel' : 'Sending messages anonymously'}
                </p>
              </div>
            </div>
          </div>
          {isHost && (
            <div className="flex items-center text-sm font-medium text-blue-600 bg-blue-50 px-3 py-1.5 rounded-full">
              <Shield className="w-4 h-4 mr-1.5" />
              Host View
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 lg:p-8 flex flex-col sm:flex-row gap-6">
        
        {/* Host Sidebar for Sessions */}
        {isHost && (
          <div className="w-full sm:w-64 lg:w-80 bg-white rounded-2xl shadow-sm border border-gray-200 flex flex-col overflow-hidden shrink-0 h-[300px] sm:h-auto">
            <div className="p-4 border-b border-gray-200 bg-gray-50">
              <h2 className="font-semibold text-gray-900 flex items-center">
                <Users className="w-4 h-4 mr-2" />
                Conversations ({sessions.length})
              </h2>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {sessions.length === 0 ? (
                <p className="text-sm text-gray-500 p-4 text-center">No inquiries yet.</p>
              ) : (
                sessions.map((sid, index) => {
                  const sessionMsgs = messages.filter(m => m.sessionId === sid);
                  const lastMsg = sessionMsgs[sessionMsgs.length - 1];
                  return (
                    <button
                      key={sid}
                      onClick={() => setSelectedSessionId(sid)}
                      className={cn(
                        "w-full text-left p-3 rounded-xl transition-colors",
                        selectedSessionId === sid 
                          ? "bg-blue-50 border border-blue-100" 
                          : "hover:bg-gray-50 border border-transparent"
                      )}
                    >
                      <div className="font-medium text-sm text-gray-900 truncate">
                        Anonymous User {index + 1}
                      </div>
                      <div className="text-xs text-gray-500 truncate mt-1">
                        {lastMsg?.text}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Chat Area */}
        <div className="flex-1 bg-white rounded-2xl shadow-sm border border-gray-200 flex flex-col overflow-hidden min-h-[400px]">
          
          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
            {isHost && !selectedSessionId ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-gray-500 space-y-4">
                <MessageSquare className="w-12 h-12 text-gray-300" />
                <p>Select a conversation from the sidebar<br/>to view and reply to messages.</p>
              </div>
            ) : displayMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-gray-500 space-y-4">
                <MessageSquare className="w-12 h-12 text-gray-300" />
                <p>No messages yet.<br/>Be the first to say something!</p>
              </div>
            ) : (
              displayMessages.map((msg) => {
                const isHostMsg = msg.senderStatus === 'host';

                return (
                  <div 
                    key={msg.id} 
                    className={cn(
                      "flex flex-col max-w-[80%]",
                      isHostMsg ? "ml-auto items-end" : "mr-auto items-start"
                    )}
                  >
                    <div className="flex items-center space-x-2 mb-1 px-1">
                      {isHostMsg ? (
                        <>
                          <span className="text-xs font-medium text-blue-600">Host</span>
                          <Shield className="w-3 h-3 text-blue-600" />
                        </>
                      ) : (
                        <>
                          <UserIcon className="w-3 h-3 text-gray-400" />
                          <span className="text-xs font-medium text-gray-500">Anonymous</span>
                        </>
                      )}
                      <span className="text-xs text-gray-400">
                        {msg.createdAt ? format(msg.createdAt.toDate(), 'h:mm a') : 'Sending...'}
                      </span>
                    </div>
                    <div 
                      className={cn(
                        "px-4 py-2.5 rounded-2xl text-sm sm:text-base",
                        isHostMsg 
                          ? "bg-blue-600 text-white rounded-tr-sm" 
                          : "bg-gray-100 text-gray-900 rounded-tl-sm"
                      )}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="p-4 bg-gray-50 border-t border-gray-200">
            <form onSubmit={handleSendMessage} className="flex space-x-2">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder={isHost ? "Reply to this anonymous user..." : "Send an anonymous message..."}
                disabled={isHost && !selectedSessionId}
                className="flex-1 rounded-full border border-gray-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white disabled:bg-gray-100 disabled:cursor-not-allowed"
                maxLength={1000}
              />
              <button
                type="submit"
                disabled={isSending || !newMessage.trim() || (isHost && !selectedSessionId)}
                className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
              >
                <Send className="w-5 h-5" />
              </button>
            </form>
          </div>

        </div>
      </main>
    </div>
  );
}
