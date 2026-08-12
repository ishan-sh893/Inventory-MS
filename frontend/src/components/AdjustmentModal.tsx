import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { adjustInventory } from '../lib/api';
import { toast } from 'sonner';
import { ArrowUpCircle, ArrowDownCircle, AlertCircle } from 'lucide-react';

interface AdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: { id: string; name: string; stockQuantity: number } | null;
  onSuccess: () => void;
}

export const AdjustmentModal: React.FC<AdjustmentModalProps> = ({ isOpen, onClose, product, onSuccess }) => {
  const [quantity, setQuantity] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || !quantity || !reason) return;

    const qtyNum = Number(quantity);
    if (qtyNum === 0) {
      toast.error('Adjustment quantity cannot be zero');
      return;
    }

    // Safety check for large adjustments
    if (Math.abs(qtyNum) > 1000) {
      if (!window.confirm(`You are about to adjust stock by ${qtyNum}. Are you sure?`)) {
        return;
      }
    }

    setIsSubmitting(true);
    try {
      await adjustInventory({
        productId: product.id,
        quantity: qtyNum,
        reason,
        notes
      });
      toast.success('Stock adjusted successfully');
      setQuantity('');
      setReason('');
      setNotes('');
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to adjust stock');
    } finally {
      setIsSubmitting(false);
    }
  };

  const qtyValue = Number(quantity) || 0;
  const isIncrease = qtyValue > 0;
  const isDecrease = qtyValue < 0;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent aria-describedby={undefined} className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Manual Stock Adjustment
          </DialogTitle>
          <DialogDescription>
            Correcting stock for <strong>{product?.name}</strong>.
            Current balance: <span className="font-semibold text-foreground">{product?.stockQuantity}</span>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="quantity">Adjustment Quantity (+ for add, - for remove)</Label>
            <div className="relative">
              <Input
                id="quantity"
                type="number"
                placeholder="e.g. 10 or -5"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
                className={isIncrease ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/50' : isDecrease ? 'border-rose-500 bg-rose-50 dark:bg-rose-900/50' : ''}
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                {isIncrease && <ArrowUpCircle className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />}
                {isDecrease && <ArrowDownCircle className="w-4 h-4 text-rose-500 dark:text-rose-400" />}
              </div>
            </div>
            {isDecrease && Math.abs(qtyValue) > (product?.stockQuantity || 0) && (
              <p className="text-[10px] text-rose-600 dark:text-rose-400 flex items-center gap-1 mt-1">
                <AlertCircle className="w-3 h-3" /> Warning: This will result in negative stock.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="reason">Reason for Adjustment</Label>
            <Select value={reason} onValueChange={setReason} required>
              <SelectTrigger>
                <SelectValue placeholder="Select a reason" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="manual correction">Manual Correction (Entry Error)</SelectItem>
                <SelectItem value="damage">Damaged / Broken Goods</SelectItem>
                <SelectItem value="audit">Inventory Audit / Cycle Count</SelectItem>
                <SelectItem value="expired">Expired Stock</SelectItem>
                <SelectItem value="lost">Lost / Stolen</SelectItem>
                <SelectItem value="gift">Gift / Promotion</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Additional Notes (Optional)</Label>
            <Input
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Brief explanation..."
            />
          </div>

          <DialogFooter className="pt-4">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={isSubmitting || !quantity || !reason}
              variant={isDecrease ? 'destructive' : 'default'}
              className={isIncrease ? 'bg-emerald-600 hover:bg-emerald-700' : ''}
            >
              {isSubmitting ? 'Processing...' : `Apply ${isIncrease ? 'Addition' : isDecrease ? 'Reduction' : 'Adjustment'}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
