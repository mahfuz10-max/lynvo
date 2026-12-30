import { withLambda } from '@netlify/aws-lambda-compat'
import serverless from 'serverless-http'
import app from '../../server/app.js'
export default withLambda(serverless(app))
export const config = { path: ['/api/*', '/r/*', '/:code([0-9][a-z0-9]{5})'] }
