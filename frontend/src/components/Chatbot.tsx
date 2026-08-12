import React, { useState, useRef, useEffect } from 'react';
import api from '../services/axios';
import { MessageCircle, X, Send, Loader2 } from 'lucide-react';

interface Message {
  id: number;
  text: string;
  sender: 'user' | 'bot';
  source?: string;
  type?: string;
}

interface FAQ {
  _id: string;
  question: string;
  answer: string;
  category: string;
}

const Chatbot: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { id: 1, text: "Hi! I'm your inventory assistant. How can I help you today?", sender: 'bot' }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [mode, setMode] = useState<'normal' | 'ai'>('normal');
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([
    "How can I increase sales?",
    "Show top selling products",
    "Why are my returns so high?",
  ]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isOpen]);

  useEffect(() => {
    const fetchFaqs = async () => {
      try {
        const response = await api.get('/chatbot');
        if (response.data && response.data.length > 0) {
          setFaqs(response.data);
          // Pick 3 random questions for suggestions from Q&A data, plus the default dynamic ones
          const randomFaqs = [...response.data].sort(() => 0.5 - Math.random()).slice(0, 3);
          setSuggestions([
            "How can I increase sales?", 
            "Show top selling products", 
            "Why are my returns so high?",
            ...randomFaqs.map(f => f.question)
          ]);
        }
      } catch (error) {
        console.error("Failed to fetch FAQs:", error);
      }
    };
    fetchFaqs();
  }, []);

  const handleSendMessage = async (text: string) => {
    if (!text.trim()) return;

    const newUserMessage: Message = { id: Date.now(), text, sender: 'user' };
    setMessages((prev) => [...prev, newUserMessage]);
    setInputValue('');
    setIsLoading(true);

    try {
      console.log("Sending mode:", mode);
      const response = await api.post(
        '/chatbot/ask',
        { message: text, mode },
        // Prevent the UI from getting stuck on "Typing..." if the backend call hangs.
        { timeout: 35000 },
      );
      // Determine source if provided by backend, otherwise infer from returned fields
      const resp = response.data || {};
      const source = resp.source || (resp.intent ? 'faq' : undefined);
      const type = resp.type;
      const newBotMessage: Message = { id: Date.now() + 1, text: resp.reply || String(resp), sender: 'bot', source, type };
      setMessages((prev) => [...prev, newBotMessage]);
    } catch (error: any) {
      console.error("Chatbot API error:", error.response?.data || error.message || error);
      
      let errorText = "Sorry, I'm having trouble connecting right now. Please try again later.";
      if (error?.code === 'ECONNABORTED' || String(error?.message || '').toLowerCase().includes('timeout')) {
        errorText = "AI request timed out. Please try again.";
      }
      if (error.response?.data?.reply) {
          errorText = error.response.data.reply;
      } else if (error.response?.status === 401) {
          errorText = "You must be logged in to use the chatbot.";
      } else if (error.response?.data?.error) {
          errorText = `Error: ${error.response.data.error}`;
      }

      const errorMessage: Message = { id: Date.now() + 1, text: errorText, sender: 'bot', source: 'error' };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSendMessage(inputValue);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-[9999]">
      {/* Chat Window */}
      {isOpen && (
        <div className="mb-4 w-80 sm:w-96 bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col h-[500px] transition-all duration-300 ease-in-out transform origin-bottom-right">
          {/* Header */}
          <div className="bg-blue-600 p-4 text-white flex justify-between items-center">
            <div>
              <h3 className="font-semibold text-lg">Inventory Assistant</h3>
              <p className="text-blue-100 text-sm">Online</p>
            </div>
            <div className="flex items-center gap-3">
              {/* Mode switch */}
              <div className="bg-blue-500/20 rounded-full p-1 flex items-center">
                <button
                  onClick={() => setMode('normal')}
                  className={`text-xs px-2 py-1 rounded-full ${mode === 'normal' ? 'bg-white dark:bg-gray-900 text-blue-700 dark:text-blue-300' : 'text-white/80'}`}
                >
                  Normal
                </button>
                <button
                  onClick={() => setMode('ai')}
                  className={`text-xs px-2 py-1 rounded-full ${mode === 'ai' ? 'bg-white dark:bg-gray-900 text-blue-700 dark:text-blue-300' : 'text-white/80'}`}
                >
                  AI
                </button>
              </div>
              <button 
                onClick={() => setIsOpen(false)}
                className="text-blue-100 hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 p-4 overflow-y-auto bg-gray-50 dark:bg-gray-900 flex flex-col gap-3">
            {messages.map((msg) => (
              <div key={msg.id} className="relative">
                <div 
                  className={`max-w-[85%] p-3 rounded-2xl text-sm ${
                    msg.sender === 'user' 
                      ? 'bg-blue-600 text-white self-end rounded-br-none' 
                      : 'bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 border border-gray-100 dark:border-gray-700 self-start rounded-bl-none shadow-sm'
                  }`}
                >
                  {msg.text.split('\n').map((line, i) => (
                    <span key={i}>
                      {line}
                      <br />
                    </span>
                  ))}
                </div>
                {/* Source badge for bot messages */}
                {msg.sender === 'bot' && (msg.source || msg.type) && (
                  <span className={`absolute -top-2 text-[10px] right-0 mr-2 inline-flex items-center px-2 py-0.5 rounded-full ${msg.type === 'ai-analysis' || msg.source === 'ai-insights' ? 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white shadow-sm' : 'bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-slate-300 dark:bg-gray-700 dark:text-gray-200'}`}>
                    {(msg.type === 'ai-analysis' || msg.source === 'ai-insights') && <span className="mr-1">✨</span>}
                    {(msg.type === 'ai-analysis' && 'AI Analysis') || (msg.source === 'ai-insights' && 'AI Analysis') || (msg.source === 'groq' && 'Groq AI') || (msg.source === 'faq' && 'FAQ') || (msg.source === 'error' && 'Error') || msg.source}
                  </span>
                )}
              </div>
            ))}
            {isLoading && (
              <div className="bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 text-gray-500 dark:text-slate-400 self-start p-3 rounded-2xl rounded-bl-none shadow-sm flex items-center gap-2">
                <Loader2 size={16} className="animate-spin" />
                <span className="text-sm">Typing...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Suggestions */}
          <div className="p-2 bg-gray-50 dark:bg-gray-900 border-t border-gray-100 dark:border-gray-800 overflow-x-auto whitespace-nowrap flex gap-2 hide-scrollbar">
            {suggestions.map((suggestion, index) => (
              <button
                key={index}
                onClick={() => handleSendMessage(suggestion)}
                className="text-xs bg-white dark:bg-gray-800 border border-blue-200 dark:border-blue-900 text-blue-600 dark:text-blue-400 px-3 py-1.5 rounded-full hover:bg-blue-50 dark:bg-blue-900/30 dark:hover:bg-blue-900/30 transition-colors whitespace-nowrap"
              >
                {suggestion}
              </button>
            ))}
          </div>

          {/* Input Area */}
          <div className="p-3 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-2 bg-gray-100 dark:bg-gray-900 rounded-full p-1 pl-4">
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type your message..."
                className="flex-1 bg-transparent border-none focus:outline-none text-sm dark:text-gray-200"
                disabled={isLoading}
              />
              <button
                onClick={() => handleSendMessage(inputValue)}
                disabled={!inputValue.trim() || isLoading}
                className="bg-blue-600 text-white p-2 rounded-full hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="bg-blue-600 text-white p-4 rounded-full shadow-xl hover:bg-blue-700 transition-all duration-300 hover:scale-110 flex items-center justify-center animate-bounce"
        >
          <MessageCircle size={28} />
        </button>
      )}
    </div>
  );
};

export default Chatbot;

