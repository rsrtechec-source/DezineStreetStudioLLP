import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export function auth(requiredRoles = []) {
  return async (req, res, next) => {
    try {
      const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
      if (!token) return res.status(401).json({ message: 'Authentication required' });
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, name: true, email: true, role: true, status: true, phone: true, city: true, company: true }
      });
      if (!user || user.status === 'INACTIVE') {
        return res.status(401).json({ message: 'Invalid or deactivated session' });
      }
      if (requiredRoles.length && !requiredRoles.includes(user.role)) {
        // SUPER_ADMIN inherits ADMIN privileges automatically
        if (!(user.role === 'SUPER_ADMIN' && requiredRoles.includes('ADMIN'))) {
          return res.status(403).json({ message: 'Insufficient permissions for this action' });
        }
      }
      req.user = user;
      next();
    } catch {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
  };
}

export async function recordAudit(userId, action, entity, entityId = null, details = '') {
  try {
    await prisma.auditLog.create({
      data: { userId, action, entity, entityId, details }
    });
  } catch (err) {
    console.warn('Audit log write skipped:', err.message);
  }
}

export async function accessibleProject(projectId, user) {
  return prisma.project.findFirst({
    where: {
      id: projectId,
      ...(user.role === 'CUSTOMER' ? { customerId: user.id } : {})
    }
  });
}
