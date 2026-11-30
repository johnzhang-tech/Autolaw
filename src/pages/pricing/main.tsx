import '../../styles/base.css';
import { PricingPage } from './PricingPage';
import { mountPage } from '../../mount';

export const page = <PricingPage />;

mountPage(page, 'pricing_viewed');
