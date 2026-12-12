"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/server/auth/session";
import { UserService } from "@/server/services/user.service";
import {
  CreateDealershipCustomerSchema,
  CreateOperatorSchema,
  CreateUserSchema,
  UpdateUserSchema,
} from "@/lib/validators";
import { ActionResult, handleActionError } from "./_shared";

export async function getUsersAction(): Promise<ActionResult<any[]>> {
  try {
    const session = await requireRole(["admin", "dealership"], {
      allowCookieRefresh: true,
    });
    const users = await UserService.getUsers(session.id, session.role);
    return { success: true, data: users };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function createUserAction(
  input: Record<string, unknown>
): Promise<ActionResult<any>> {
  try {
    const session = await requireRole(["admin"], { allowCookieRefresh: true });
    const parsed = CreateUserSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid user fields",
      };
    }

    const { assignedMachineIds, ...userData } = parsed.data;
    const created = await UserService.createUser(
      userData,
      assignedMachineIds,
      session.id
    );
    revalidatePath("/admin/user");
    revalidatePath("/admin/machine");
    return {
      success: true,
      data: created,
      message: "User created successfully",
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function updateUserAction(
  id: string,
  input: Record<string, unknown>
): Promise<ActionResult<any>> {
  try {
    await requireRole(["admin"], { allowCookieRefresh: true });
    const parsed = UpdateUserSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid update fields",
      };
    }

    const updated = await UserService.updateUser(id, parsed.data);
    revalidatePath("/admin/user");
    revalidatePath("/admin/machine");
    return {
      success: true,
      data: updated,
      message: "User updated successfully",
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function deleteUserAction(id: string): Promise<ActionResult<any>> {
  try {
    const session = await requireRole(["admin"], { allowCookieRefresh: true });
    if (session.id === id) {
      return { success: false, error: "You cannot delete your own active account" };
    }
    const res = await UserService.softDeleteUser(id);
    revalidatePath("/admin/user");
    revalidatePath("/admin/machine");
    revalidatePath("/admin/trash");
    return {
      success: true,
      data: res,
      message: "User moved to trash successfully",
    };
  } catch (err) {
    return handleActionError(err);
  }
}

/* Dealership -> Customers */
export async function getDealershipCustomersAction(): Promise<ActionResult<any[]>> {
  try {
    const session = await requireRole(["dealership"], {
      allowCookieRefresh: true,
    });
    const customers = await UserService.getDealershipCustomers(session.id);
    return { success: true, data: customers };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function createDealershipCustomerAction(
  input: Record<string, unknown>
): Promise<ActionResult<any>> {
  try {
    const session = await requireRole(["dealership"], {
      allowCookieRefresh: true,
    });
    const parsed = CreateDealershipCustomerSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid customer fields",
      };
    }
    const customer = await UserService.createDealershipCustomer(
      session.id,
      parsed.data
    );
    revalidatePath("/dealership/users");
    revalidatePath("/dealership/machines");
    return {
      success: true,
      data: customer,
      message: "Customer added successfully! Default password is their mobile number.",
    };
  } catch (err) {
    return handleActionError(err);
  }
}

/* Customer -> Operators */
export async function getOperatorsAction(): Promise<ActionResult<any[]>> {
  try {
    const session = await requireRole(["customer"], {
      allowCookieRefresh: true,
    });
    const operators = await UserService.getOperators(session.id);
    return { success: true, data: operators };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function createOperatorAction(
  input: Record<string, unknown>
): Promise<ActionResult<any>> {
  try {
    const session = await requireRole(["customer"], {
      allowCookieRefresh: true,
    });
    const parsed = CreateOperatorSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid operator fields",
      };
    }
    const operator = await UserService.createOperator(session.id, parsed.data);
    revalidatePath("/customer");
    return {
      success: true,
      data: operator,
      message: "Operator created successfully",
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function deleteOperatorAction(
  operatorId: string
): Promise<ActionResult<null>> {
  try {
    const session = await requireRole(["customer"], {
      allowCookieRefresh: true,
    });
    await UserService.deleteOperator(session.id, operatorId);
    revalidatePath("/customer");
    return {
      success: true,
      data: null,
      message: "Operator deleted successfully",
    };
  } catch (err) {
    return handleActionError(err);
  }
}
