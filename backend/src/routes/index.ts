import { Router } from 'express';
import adminRoutes from './admin.routes';
import authRoutes from './auth.routes';
import contactRoutes from './contact.routes';
import contentRoutes from './content.routes';
import haiderRoutes from './haider.routes';
import quotesRoutes from './quotes.routes';
import servicesRoutes from './services.routes';
import websiteRoutes from './website.routes';

const apiRouter = Router();

apiRouter.use('/auth', authRoutes);
apiRouter.use('/contact', contactRoutes);
apiRouter.use('/quotes', quotesRoutes);
apiRouter.use('/services', servicesRoutes);
apiRouter.use('/haider', haiderRoutes);
apiRouter.use('/admin', adminRoutes);
apiRouter.use('/', websiteRoutes); // /website/bootstrap, /website/controls, /pages, /testimonials
apiRouter.use('/', contentRoutes); // /faqs, /portfolio, /site-settings

export default apiRouter;
