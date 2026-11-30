import '../../styles/base.css';
import { ScheduleCallPage } from './ScheduleCallPage';
import { mountPage } from '../../mount';

export const page = <ScheduleCallPage />;

mountPage(page, 'schedule_started');
