import assert from 'node:assert/strict'
import bcrypt from 'bcrypt'
import mongoose from 'mongoose'
import { test } from 'node:test'
import Department from '../src/models/department.js'
import User from '../src/models/user.js'
import { USER_ROLES } from '../src/constants/roles.js'
import { createInitialAdmin } from '../src/services/bootstrap-admin-service.js'

const department = {
  _id: new mongoose.Types.ObjectId(),
  name: 'Computer Science and Engineering',
  code: 'CSE',
  isActive: true,
}

test('bootstrap creates the CSE department and stores a bcrypt hash for an institution-wide admin', async (t) => {
  let createdUser
  let createdDepartment

  t.mock.method(User, 'exists', async (filter) => {
    if (filter.role === USER_ROLES.ADMIN) return null
    assert.deepEqual(filter, { email: 'admin@facultytrack.com' })
    return null
  })
  t.mock.method(Department, 'findOne', async () => null)
  t.mock.method(Department, 'create', async (values) => {
    createdDepartment = values
    return department
  })
  t.mock.method(User, 'create', async (values) => {
    createdUser = values
    return { _id: new mongoose.Types.ObjectId(), ...values }
  })

  await createInitialAdmin({
    email: 'admin@facultytrack.com',
    password: 'a-secure-test-password',
  })

  assert.deepEqual(createdDepartment, {
    name: 'Computer Science and Engineering',
    code: 'CSE',
  })
  assert.equal(createdUser.firstName, 'System')
  assert.equal(createdUser.lastName, 'Administrator')
  assert.equal(createdUser.role, USER_ROLES.ADMIN)
  assert.equal(createdUser.department, null)
  assert.notEqual(createdUser.passwordHash, 'a-secure-test-password')
  assert.equal(await bcrypt.compare('a-secure-test-password', createdUser.passwordHash), true)
})

test('bootstrap reuses an active CSE department', async (t) => {
  let createDepartmentCalled = false

  t.mock.method(User, 'exists', async () => null)
  t.mock.method(Department, 'findOne', async () => department)
  t.mock.method(Department, 'create', async () => {
    createDepartmentCalled = true
    return department
  })
  t.mock.method(User, 'create', async (values) => values)

  await createInitialAdmin({
    email: 'admin@facultytrack.com',
    password: 'a-secure-test-password',
  })

  assert.equal(createDepartmentCalled, false)
})

test('bootstrap refuses an existing admin or duplicate initial admin email before writing', async (t) => {
  let departmentLookupCalled = false
  let userCreateCalled = false

  t.mock.method(User, 'exists', async (filter) => (
    filter.role === USER_ROLES.ADMIN ? { _id: new mongoose.Types.ObjectId() } : null
  ))
  t.mock.method(Department, 'findOne', async () => {
    departmentLookupCalled = true
    return null
  })
  t.mock.method(Department, 'create', async () => {
    throw new Error('Department should not be created.')
  })
  t.mock.method(User, 'create', async () => {
    userCreateCalled = true
  })

  await assert.rejects(
    createInitialAdmin({ email: 'admin@facultytrack.com', password: 'a-secure-test-password' }),
    /An administrator already exists/,
  )

  assert.equal(departmentLookupCalled, false)
  assert.equal(userCreateCalled, false)
})

test('bootstrap refuses an initial admin email already used by a non-admin account', async (t) => {
  let departmentLookupCalled = false

  t.mock.method(User, 'exists', async (filter) => (
    filter.role === USER_ROLES.ADMIN ? null : { _id: new mongoose.Types.ObjectId() }
  ))
  t.mock.method(Department, 'findOne', async () => {
    departmentLookupCalled = true
    return null
  })

  await assert.rejects(
    createInitialAdmin({ email: 'admin@facultytrack.com', password: 'a-secure-test-password' }),
    /An account already uses INITIAL_ADMIN_EMAIL/,
  )
  assert.equal(departmentLookupCalled, false)
})
