import "./styles/base.css";
import App from "./App.tsx";
import { mountPage } from './mount';

export const page = <App />;

mountPage(page, 'landing_viewed');
