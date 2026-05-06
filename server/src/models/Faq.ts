import mongoose, { Document, Schema } from 'mongoose';

export interface IFaq extends Document {
  question: string;
  answer: string;
  category: string;
  intent: string;
}

const faqSchema = new Schema<IFaq>({
  question: { type: String, required: true },
  answer: { type: String, required: true },
  category: { type: String, required: true },
  intent: { type: String, required: true }
}, {
  timestamps: true
});

// Index for text search (fuzzy search fallback)
faqSchema.index({ question: 'text' });

export default mongoose.model<IFaq>('Faq', faqSchema);
