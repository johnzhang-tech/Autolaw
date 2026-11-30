import { StrictMode } from 'react';
import '../../src/styles/base.css';
import { PostPage } from '../../src/pages/blog/PostPage';
import { mountPage } from '../../src/mount';

export const page = <StrictMode><PostPage slug="evaluating-ai-case-intelligence" /></StrictMode>;

mountPage(page);
