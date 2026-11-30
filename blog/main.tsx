import { StrictMode } from 'react';
import '../src/styles/base.css';
import { BlogIndexPage } from '../src/pages/blog/BlogIndexPage';
import { mountPage } from '../src/mount';

export const page = <StrictMode><BlogIndexPage /></StrictMode>;

mountPage(page);
