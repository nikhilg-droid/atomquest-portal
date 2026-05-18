import { NextResponse } from 'next/server';
import { db, initDB, isDBSeeded } from '@/lib/db';

export async function POST() {
  try {
    await initDB();
    const seeded = await isDBSeeded();
    if (seeded) return NextResponse.json({ message: 'Already seeded' });

    // Users
    await db.executeMultiple(`
      INSERT INTO users (name, email, password, role, department) VALUES
        ('Sita Raman', 'admin@atomquest.in', 'admin123', 'admin', 'HR'),
        ('Rajan Kumar', 'manager1@atomquest.in', 'manager123', 'manager', 'Engineering'),
        ('Meena Pillai', 'manager2@atomquest.in', 'manager123', 'manager', 'Operations');

      INSERT INTO users (name, email, password, role, manager_id, department) VALUES
        ('Priya Nair', 'priya@atomquest.in', 'emp123', 'employee', 2, 'Engineering'),
        ('Arjun Sharma', 'arjun@atomquest.in', 'emp123', 'employee', 2, 'Engineering'),
        ('Divya Menon', 'divya@atomquest.in', 'emp123', 'employee', 3, 'Operations'),
        ('Karthik Raj', 'karthik@atomquest.in', 'emp123', 'employee', 3, 'Operations');

      INSERT INTO cycles (name, phase, year, is_active) VALUES
        ('FY 2025-26', 'q1', 2025, 1);
    `);

    // Goals for Priya (employee id=4, cycle id=1)
    await db.executeMultiple(`
      INSERT INTO goals (title, description, thrust_area, uom_type, target_value, weightage, status, owner_id, approver_id, cycle_id) VALUES
        ('Deliver 3 product features', 'Ship 3 major product features in Q1-Q2', 'Product Delivery', 'min', 3, 30, 'locked', 4, 2, 1),
        ('Reduce bug backlog', 'Reduce open bug count below 20', 'Quality', 'max', 20, 25, 'locked', 4, 2, 1),
        ('Complete AWS certification', 'Clear AWS Solutions Architect exam', 'Learning & Development', 'timeline', null, 20, 'locked', 4, 2, 1),
        ('Zero critical incidents', 'Zero P1/P2 incidents in production', 'Reliability', 'zero', 0, 25, 'locked', 4, 2, 1);

      UPDATE goals SET target_date = date('now','+90 days') WHERE owner_id = 4 AND uom_type = 'timeline';

      INSERT INTO goals (title, description, thrust_area, uom_type, target_value, weightage, status, owner_id, approver_id, cycle_id) VALUES
        ('Code review turnaround < 24h', 'Ensure all PRs reviewed within 24 hours', 'Team Collaboration', 'max', 24, 25, 'locked', 5, 2, 1),
        ('Deploy 2 microservices', 'Migrate monolith components to microservices', 'Architecture', 'min', 2, 30, 'locked', 5, 2, 1),
        ('Achieve 85% test coverage', 'Raise unit test coverage to 85%', 'Quality', 'min', 85, 25, 'approved', 5, 2, 1),
        ('Upskill in Kubernetes', 'Complete internal Kubernetes training', 'Learning & Development', 'timeline', null, 20, 'submitted', 5, 2, 1);

      UPDATE goals SET target_date = date('now','+120 days') WHERE owner_id = 5 AND uom_type = 'timeline';

      INSERT INTO goals (title, description, thrust_area, uom_type, target_value, weightage, status, owner_id, approver_id, cycle_id) VALUES
        ('Reduce SLA breaches to zero', 'Achieve zero SLA breaches in ops', 'Service Excellence', 'zero', 0, 30, 'locked', 6, 3, 1),
        ('Process 500 tickets/month', 'Handle at least 500 support tickets monthly', 'Productivity', 'min', 500, 30, 'locked', 6, 3, 1),
        ('Vendor audit compliance', 'Complete all 4 quarterly vendor audits', 'Compliance', 'min', 4, 40, 'approved', 6, 3, 1);

      INSERT INTO goals (title, description, thrust_area, uom_type, target_value, weightage, status, owner_id, approver_id, cycle_id) VALUES
        ('Onboard 2 new vendors', 'Successfully onboard 2 new strategic vendors', 'Vendor Management', 'min', 2, 40, 'locked', 7, 3, 1),
        ('Reduce procurement cost 10%', 'Cut procurement costs by 10% vs last FY', 'Cost Optimisation', 'max', 90, 35, 'locked', 7, 3, 1),
        ('Process improvement initiative', 'Implement 1 process improvement', 'Innovation', 'min', 1, 25, 'draft', 7, 3, 1);

      INSERT INTO checkins (goal_id, quarter, actual_value, status, score) VALUES
        (1, 'q1', 2, 'on_track', 0.67),
        (2, 'q1', 35, 'at_risk', 0.57),
        (3, 'q1', null, 'not_started', 0),
        (4, 'q1', 0, 'completed', 1.0);

      INSERT INTO checkins (goal_id, quarter, actual_value, status, score, manager_comment) VALUES
        (1, 'q1', 2, 'on_track', 0.67, 'Good progress Priya, keep the momentum for Q2.');
    `);

    return NextResponse.json({ message: 'Seeded successfully' });
  } catch (err: unknown) {
    console.error(err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
