import Department from '../models/department.js'
import User from '../models/user.js'
import { ApiError } from '../utils/api-error.js'

export async function listDepartments(_req, res) {
  const departments = await Department.find().sort({ name: 1 })
  res.status(200).json({ departments })
}

export async function listDepartmentOptions(_req, res) {
  const departments = await Department.find({ isActive: true })
    .select('name code')
    .sort({ name: 1 })
  res.status(200).json({ departments })
}

export async function createDepartment(req, res) {
  const department = await Department.create({
    name: req.validatedBody.name,
    code: req.validatedBody.code,
  })
  res.status(201).json({ department })
}

export async function updateDepartment(req, res) {
  const { departmentId } = req.validatedParams
  const changes = req.validatedBody

  if (changes.isActive === false) {
    const assignedUser = await User.exists({ department: departmentId, isActive: true })
    if (assignedUser) {
      throw new ApiError(409, 'DEPARTMENT_IN_USE', 'Reassign or deactivate department users first.')
    }
    if (changes.isActive !== undefined) {
      changes.status = changes.isActive ? 'ACTIVE' : 'INACTIVE'
    } else if (changes.status !== undefined) {
      changes.isActive = changes.status === 'ACTIVE'
    }
  }

  const department = await Department.findByIdAndUpdate(departmentId, changes, {
    new: true,
    runValidators: true,
  })

  if (!department) {
    throw new ApiError(404, 'DEPARTMENT_NOT_FOUND', 'The department was not found.')
  }

  res.status(200).json({ department })
}
