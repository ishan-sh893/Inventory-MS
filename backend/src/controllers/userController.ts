import { Request, Response } from 'express';
import User from '../models/User';
import Store from '../models/Store';

import bcrypt from 'bcrypt';

export const getProfile = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?.userId || (req as any).user?.id;
        const user = await User.findById(userId).select('-passwordHash').lean();
        if (!user) return res.status(404).json({ message: 'User not found' });
        res.json(user);
    } catch (err: any) {
        console.error('getProfile error:', err.message);
        res.status(500).json({ message: 'Server Error' });
    }
};

export const getUsers = async (req: Request, res: Response) => {
    try {
        const users = await User.find().select('-passwordHash').sort({ createdAt: -1 }).lean();
        res.json(users);
    } catch (err: any) {
        console.error('getUsers error:', err.message);
        res.status(500).json({ message: 'Server Error' });
    }
};

export const updateUser = async (req: Request, res: Response) => {
    try {
        const { password, role, name, email } = req.body;
        const updateData: any = { name, email };

        if (role) updateData.role = role;
        
        if (password) {
            const salt = await bcrypt.genSalt(10);
            updateData.passwordHash = await bcrypt.hash(password, salt);
        }

        const user = await User.findByIdAndUpdate(req.params.id, updateData, { new: true }).select('-passwordHash').lean();
        if (!user) return res.status(404).json({ message: 'User not found' });
        res.json(user);
    } catch (err: any) {
        console.error('updateUser error:', err.message);
        res.status(400).json({ message: 'Failed to update user' });
    }
};

export const deleteUser = async (req: Request, res: Response) => {
    try {
        const currentUserId = (req as any).user?.userId || (req as any).user?.id;
        if (req.params.id === currentUserId) {
            return res.status(400).json({ message: 'You cannot delete yourself' });
        }

        const user = await User.findByIdAndDelete(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });
        res.json({ message: 'User deleted' });
    } catch (err: any) {
        console.error('deleteUser error:', err.message);
        res.status(500).json({ message: 'Failed to delete user' });
    }
};

export const updateProfile = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?.userId || (req as any).user?.id;
        const { currentPassword, newPassword } = req.body;
        
        if (newPassword) {
            if (!currentPassword) {
                return res.status(400).json({ message: 'Current password is required to set a new password' });
            }
            const user = await User.findById(userId);
            if (!user) return res.status(404).json({ message: 'User not found' });
            
            const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
            if (!isMatch) return res.status(400).json({ message: 'Current password is incorrect' });
            
            const salt = await bcrypt.genSalt(10);
            user.passwordHash = await bcrypt.hash(newPassword, salt);
            await user.save();
        }
        res.json({ message: 'Password updated successfully' });
    } catch (err: any) {
        console.error('updateProfile error:', err.message);
        res.status(400).json({ message: 'Failed to update password' });
    }
};

export const assignUserStore = async (req: Request, res: Response) => {
    try {
        const { userId, storeId } = req.body;
        if (!userId || !storeId) {
            return res.status(400).json({ message: 'userId and storeId are required' });
        }
        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found' });

        if (!user.storeIds) user.storeIds = [];
        const alreadyAssigned = user.storeIds.some((id) => id.toString() === storeId);
        if (alreadyAssigned) {
            return res.status(400).json({ message: 'User already assigned to this store' });
        }
        user.storeIds.push(storeId as any);
        await user.save();

        const updated = await User.findById(userId).select('-passwordHash').populate('storeIds', 'name').lean();
        res.json(updated);
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
};

export const removeUserStore = async (req: Request, res: Response) => {
    try {
        const { userId, storeId } = req.params;
        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found' });

        user.storeIds = (user.storeIds || []).filter((id) => id.toString() !== storeId);
        await user.save();

        const updated = await User.findById(userId).select('-passwordHash').populate('storeIds', 'name').lean();
        res.json(updated);
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
};

export const getUserStores = async (req: Request, res: Response) => {
    try {
        const user = await User.findById(req.params.userId)
            .select('storeIds name email role')
            .populate('storeIds', 'name city status')
            .lean();
        if (!user) return res.status(404).json({ message: 'User not found' });
        res.json(user);
    } catch (err: any) {
        res.status(500).json({ message: err.message });
    }
};
