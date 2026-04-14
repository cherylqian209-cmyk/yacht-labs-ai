import { useState } from 'react';
import { toast } from 'sonner';
import { auth } from '../../firebase';
import { createCheckoutSession } from '../../lib/stripe';

export const useUpgradeAction = () => {
  const [isUpgrading, setIsUpgrading] = useState(false);

  const handleUpgrade = async () => {
    if (!auth.currentUser) {
      toast.error('Please sign in to upgrade.');
      return;
    }

    setIsUpgrading(true);
    try {
      await createCheckoutSession('', auth.currentUser.uid, 'pro');
    } catch (error: any) {
      toast.error('Checkout failed', {
        description: error.message || 'Please ensure STRIPE_SECRET_KEY and STRIPE_PRICE_ID_PRO are set in secrets.',
      });
    } finally {
      setIsUpgrading(false);
    }
  };

  return { isUpgrading, handleUpgrade };
};
