import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../components/AuthContext';
import { MessageSquare, ArrowRight } from 'lucide-react';

export default function Landing() {
  const { user, signInWithGoogle } = useAuth();
  const navigate = useNavigate();

  const handleGetStarted = async () => {
    if (user) {
      navigate('/dashboard');
    } else {
      await signInWithGoogle();
      // After successful sign in, the user state will update and we can navigate.
      // However, to be safe, we can just navigate to dashboard and let it handle the loading state.
      navigate('/dashboard');
    }
  };

  // Automatically redirect to dashboard if user is already logged in
  useEffect(() => {
    if (user) {
      navigate('/dashboard');
    }
  }, [user, navigate]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      <div className="max-w-3xl w-full text-center space-y-8">
        <div className="flex justify-center mb-8">
          <div className="bg-blue-600 p-4 rounded-2xl shadow-lg">
            <MessageSquare className="w-16 h-16 text-white" />
          </div>
        </div>
        
        <h1 className="text-5xl md:text-6xl font-extrabold text-gray-900 tracking-tight">
          Pass the Message
        </h1>
        
        <p className="text-xl text-gray-600 max-w-2xl mx-auto">
          Create real-time anonymous channels instantly. Share a link, and let anyone send messages directly to your dashboard.
        </p>

        <div className="pt-8">
          <button
            onClick={handleGetStarted}
            className="inline-flex items-center justify-center px-8 py-4 text-lg font-medium text-white bg-blue-600 rounded-full hover:bg-blue-700 transition-colors shadow-lg hover:shadow-xl transform hover:-translate-y-1"
          >
            {user ? 'Go to Dashboard' : 'Sign in with Google to Host'}
            <ArrowRight className="ml-2 w-5 h-5" />
          </button>
        </div>

        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-8 text-left">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <h3 className="font-semibold text-lg mb-2">1. Create a Channel</h3>
            <p className="text-gray-600">Sign in and create a unique channel in seconds.</p>
          </div>
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <h3 className="font-semibold text-lg mb-2">2. Share the Link</h3>
            <p className="text-gray-600">Send your channel URL to anyone. No signup required for them.</p>
          </div>
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <h3 className="font-semibold text-lg mb-2">3. Receive Messages</h3>
            <p className="text-gray-600">Watch anonymous messages appear in real-time on your screen.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
