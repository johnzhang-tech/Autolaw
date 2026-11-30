import { StrictMode } from 'react';
import '../../src/styles/base.css';
import { FeaturePage } from '../../src/pages/product/FeaturePage';
import { mountPage } from '../../src/mount';

export const page = <StrictMode><FeaturePage id="demand-packages" /></StrictMode>;

mountPage(page);
