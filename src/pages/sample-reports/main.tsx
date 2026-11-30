import '../../styles/base.css';
import { SampleReportsPage } from './SampleReportsPage';
import { mountPage } from '../../mount';

export const page = <SampleReportsPage />;

mountPage(page, 'sample_viewed');
