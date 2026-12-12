import connectDB, { withTransaction } from "@/server/db/connect";
import User, { IUser, UserRoleType } from "@/server/db/models/user.model";
import Machine from "@/server/db/models/machine.model";
import { verifyRefreshToken } from "@/server/auth/jwt";
import { serializeDoc } from "@/lib/utils";

export class UserService {
  static async authenticateUser(email: string, password: string) {
    await connectDB();
    const formattedEmail = email.toLowerCase().trim();
    const user = await User.findOne({
      email: formattedEmail,
      isDeleted: { $ne: true },
    });
    if (!user) throw new Error("Invalid email or password");

    const isMatch = await user.comparePassword(password);
    if (!isMatch) throw new Error("Invalid email or password");

    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    user.refreshToken = refreshToken;
    await user.save();

    return {
      user: serializeDoc({
        _id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        phoneNumber: user.phoneNumber,
        location: user.location || "",
        state: user.state,
        country: user.country,
        isFirstLogin: user.isFirstLogin,
        razorpayKeyId: user.razorpayKeyId || "",
      }),
      accessToken,
      refreshToken,
    };
  }

  static async refreshAccessToken(token: string) {
    await connectDB();
    const decoded = verifyRefreshToken(token);
    const user = await User.findOne({
      _id: decoded.id,
      refreshToken: token,
      isDeleted: { $ne: true },
    });
    if (!user) throw new Error("Invalid refresh token");
    return { accessToken: user.generateAccessToken() };
  }

  static async logout(userId: string) {
    await connectDB();
    await User.updateOne({ _id: userId }, { $set: { refreshToken: null } });
  }

  static async changePassword(
    userId: string,
    oldPassword: string,
    newPassword: string
  ) {
    await connectDB();
    const user = await User.findById(userId).select("+password");
    if (!user) throw new Error("User not found");

    const isMatch = await user.comparePassword(oldPassword);
    if (!isMatch) throw new Error("Current password is incorrect");

    user.password = newPassword;
    user.isFirstLogin = false;
    await user.save();
  }

  static async getProfile(userId: string) {
    await connectDB();
    const user = await User.findOne({ _id: userId, isDeleted: { $ne: true } })
      .select("-password -refreshToken -razorpayKeySecret")
      .lean();
    if (!user) throw new Error("User not found");
    return serializeDoc(user);
  }

  static async updateProfile(
    userId: string,
    data: {
      name?: string;
      phoneNumber?: string;
      location?: string;
      razorpayKeyId?: string;
      razorpayKeySecret?: string;
    }
  ) {
    await connectDB();
    const user = await User.findById(userId);
    if (!user) throw new Error("User not found");

    if (data.phoneNumber && data.phoneNumber.trim() !== "") {
      if (!/^[0-9]{10}$/.test(data.phoneNumber)) {
        throw new Error("Phone number must be 10 digits");
      }
      user.phoneNumber = data.phoneNumber.trim();
    }

    if (data.name !== undefined) user.name = data.name.trim();
    if (data.location !== undefined) user.location = data.location.trim();
    if (data.razorpayKeyId !== undefined)
      user.razorpayKeyId = data.razorpayKeyId.trim();
    if (data.razorpayKeySecret && data.razorpayKeySecret.trim() !== "") {
      user.razorpayKeySecret = data.razorpayKeySecret.trim();
    }

    await user.save();
    return serializeDoc({
      _id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      phoneNumber: user.phoneNumber,
      location: user.location || "",
      state: user.state,
      country: user.country,
      razorpayKeyId: user.razorpayKeyId || "",
    });
  }

  static async getUsers(requesterId: string, role: UserRoleType) {
    await connectDB();
    let query: Record<string, unknown> = { isDeleted: { $ne: true } };
    if (role === "dealership") {
      query = { parent: requesterId, role: "customer", isDeleted: { $ne: true } };
    } else if (role !== "admin") {
      throw new Error("Forbidden");
    }

    const users = await User.find(query)
      .select("-password -refreshToken -razorpayKeySecret")
      .populate("assignedMachines", "machineId location status")
      .sort({ createdAt: -1 })
      .lean();

    const sanitized = users.map((u: any) => {
      if (role !== "admin" && u._id.toString() !== requesterId) {
        delete u.razorpayKeyId;
      }
      return u;
    });

    return serializeDoc(sanitized);
  }

  static async createUser(
    userData: Partial<IUser>,
    assignedMachineIds: string[],
    parentId: string
  ) {
    return await withTransaction(async (session) => {
      const { email, phoneNumber, role } = userData;

      const existingPhone = await User.findOne({ phoneNumber }).session(session);
      if (existingPhone) {
        throw new Error("This mobile number is already registered with another account");
      }

      const existingEmail = await User.findOne({
        email: email?.toLowerCase().trim(),
      }).session(session);
      if (existingEmail) {
        throw new Error("This email is already registered with another account");
      }

      if (assignedMachineIds.length > 0) {
        const machines = await Machine.find({
          _id: { $in: assignedMachineIds },
          isDeleted: { $ne: true },
        }).session(session);
        if (machines.length !== assignedMachineIds.length) {
          throw new Error("Some machines do not exist in the system");
        }
        const alreadyAssigned = machines.filter(
          (m) => m.assignedTo !== null || m.dealership !== null || m.operatorId !== null
        );
        if (alreadyAssigned.length > 0) {
          throw new Error("Some machines are already assigned to other users");
        }
      }

      const [user] = await User.create(
        [
          {
            ...userData,
            parent: parentId,
            assignedMachines: [],
          },
        ],
        { session: session || undefined }
      );

      if (assignedMachineIds.length > 0) {
        const updateData: Record<string, unknown> = {};
        if (role === "dealership") updateData.dealership = user._id;
        else if (role === "operator") updateData.operatorId = user._id;
        else if (role === "customer") updateData.assignedTo = user._id;

        await Machine.updateMany(
          { _id: { $in: assignedMachineIds } },
          { $set: updateData },
          { session: session || undefined }
        );

        user.assignedMachines = assignedMachineIds;
        await user.save({ session: session || undefined });
      }

      const created = await User.findById(user._id)
        .select("-password -refreshToken -razorpayKeySecret")
        .populate("assignedMachines", "machineId location status totalTaps")
        .session(session)
        .lean();

      return serializeDoc(created);
    });
  }

  static async updateUser(
    id: string,
    payload: {
      name?: string;
      email?: string;
      phoneNumber?: string;
      location?: string;
      state?: string;
      assignedMachineIds?: string[];
      razorpayKeyId?: string;
      razorpayKeySecret?: string;
    }
  ) {
    return await withTransaction(async (session) => {
      const user = await User.findById(id).session(session);
      if (!user || user.isDeleted) throw new Error("User not found");

      if (payload.assignedMachineIds !== undefined) {
        const nextIds = payload.assignedMachineIds;
        const oldAssigned = user.assignedMachines.map((m) => m.toString());
        const toAdd = nextIds.filter((m) => !oldAssigned.includes(m));
        const toRemove = oldAssigned.filter((m) => !nextIds.includes(m));

        if (toRemove.length > 0) {
          const clearData: Record<string, unknown> = {};
          if (user.role === "dealership") clearData.dealership = null;
          else if (user.role === "operator") clearData.operatorId = null;
          else if (user.role === "customer") clearData.assignedTo = null;

          await Machine.updateMany(
            { _id: { $in: toRemove } },
            { $set: clearData },
            { session: session || undefined }
          );
        }

        if (toAdd.length > 0) {
          const validMachines = await Machine.find({
            _id: { $in: toAdd },
            isDeleted: { $ne: true },
          }).session(session);
          if (validMachines.length !== toAdd.length) {
            throw new Error("Some machines do not exist");
          }

          const assignData: Record<string, unknown> = {};
          if (user.role === "dealership") assignData.dealership = user._id;
          else if (user.role === "operator") assignData.operatorId = user._id;
          else if (user.role === "customer") assignData.assignedTo = user._id;

          await Machine.updateMany(
            { _id: { $in: toAdd } },
            { $set: assignData },
            { session: session || undefined }
          );
        }

        user.assignedMachines = nextIds;
      }

      if (payload.name !== undefined) user.name = payload.name;
      if (payload.email !== undefined) user.email = payload.email;
      if (payload.phoneNumber !== undefined) user.phoneNumber = payload.phoneNumber;
      if (payload.location !== undefined) user.location = payload.location;
      if (payload.state !== undefined) user.state = payload.state;
      if (payload.razorpayKeyId !== undefined)
        user.razorpayKeyId = payload.razorpayKeyId;
      if (payload.razorpayKeySecret && payload.razorpayKeySecret.trim() !== "") {
        user.razorpayKeySecret = payload.razorpayKeySecret.trim();
      }

      await user.save({ session: session || undefined });

      const populated = await User.findById(user._id)
        .select("-password -refreshToken -razorpayKeySecret")
        .populate("assignedMachines", "machineId location status totalTaps")
        .session(session)
        .lean();

      return serializeDoc(populated);
    });
  }

  static async softDeleteUser(userId: string) {
    return await withTransaction(async (session) => {
      const user = await User.findById(userId).session(session);
      if (!user) throw new Error("User not found");

      let affectedMachines: any[] = [];
      let modifiedCount = 0;

      if (user.role === "dealership") {
        affectedMachines = await Machine.find({ dealership: user._id }).session(session);
        const res = await Machine.updateMany(
          { dealership: user._id },
          { $set: { dealership: null, assignedTo: null, operatorId: null } },
          { session: session || undefined }
        );
        modifiedCount = res.modifiedCount || 0;
      } else if (user.role === "customer") {
        affectedMachines = await Machine.find({ assignedTo: user._id }).session(session);
        const res = await Machine.updateMany(
          { assignedTo: user._id },
          { $set: { assignedTo: null, operatorId: null } },
          { session: session || undefined }
        );
        modifiedCount = res.modifiedCount || 0;
      } else if (user.role === "operator") {
        affectedMachines = await Machine.find({ operatorId: user._id }).session(session);
        const res = await Machine.updateMany(
          { operatorId: user._id },
          { $set: { operatorId: null } },
          { session: session || undefined }
        );
        modifiedCount = res.modifiedCount || 0;
      } else {
        affectedMachines = await Machine.find({
          $or: [
            { dealership: user._id },
            { assignedTo: user._id },
            { operatorId: user._id },
          ],
        }).session(session);
        const res = await Machine.updateMany(
          {
            $or: [
              { dealership: user._id },
              { assignedTo: user._id },
              { operatorId: user._id },
            ],
          },
          { $set: { dealership: null, assignedTo: null, operatorId: null } },
          { session: session || undefined }
        );
        modifiedCount = res.modifiedCount || 0;
      }

      user.assignedMachines = [];
      user.isDeleted = true;
      user.deletedAt = new Date();
      user.refreshToken = null;
      await user.save({ session: session || undefined });

      return serializeDoc({
        deletedUser: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
        },
        machinesAffected: affectedMachines.map((m) => ({
          id: m._id.toString(),
          machineId: m.machineId,
          location: m.location,
        })),
        totalMachinesUpdated: modifiedCount,
      });
    });
  }

  static async createDealershipCustomer(
    dealershipId: string,
    payload: {
      name: string;
      email: string;
      phoneNumber: string;
      location: string;
      assignedMachineIds?: string[];
    }
  ) {
    return await withTransaction(async (session) => {
      const exists = await User.findOne({
        $or: [{ email: payload.email.toLowerCase().trim() }, { phoneNumber: payload.phoneNumber.trim() }],
      }).session(session);
      if (exists) throw new Error("User with this email or phone already exists");

      const parentDealer = await User.findById(dealershipId).session(session);
      if (!parentDealer) throw new Error("Dealership not found");

      const machineIds = payload.assignedMachineIds || [];
      let validatedMachines: any[] = [];
      if (machineIds.length > 0) {
        validatedMachines = await Machine.find({
          _id: { $in: machineIds },
          dealership: parentDealer._id,
          assignedTo: null,
          isDeleted: { $ne: true },
        }).session(session);

        if (validatedMachines.length !== machineIds.length) {
          throw new Error("Some machines are invalid or already sold");
        }
      }

      const [customer] = await User.create(
        [
          {
            name: payload.name,
            email: payload.email.toLowerCase().trim(),
            phoneNumber: payload.phoneNumber.trim(),
            location: payload.location,
            state: parentDealer.state,
            country: parentDealer.country,
            role: "customer",
            parent: parentDealer._id,
            assignedMachines: validatedMachines.map((m) => m._id),
          },
        ],
        { session: session || undefined }
      );

      if (validatedMachines.length > 0) {
        await Machine.updateMany(
          { _id: { $in: validatedMachines.map((m) => m._id) } },
          { $set: { assignedTo: customer._id } },
          { session: session || undefined }
        );
      }

      return serializeDoc({
        id: customer._id.toString(),
        name: customer.name,
        email: customer.email,
      });
    });
  }

  static async getDealershipCustomers(dealershipId: string) {
    await connectDB();
    const customers = await User.find({
      parent: dealershipId,
      role: "customer",
      isDeleted: { $ne: true },
    })
      .select("-password -refreshToken -razorpayKeySecret")
      .populate("assignedMachines", "machineId location status")
      .sort({ createdAt: -1 })
      .lean();
    return serializeDoc(customers);
  }

  static async createOperator(
    customerId: string,
    payload: {
      name: string;
      email: string;
      phoneNumber: string;
      location?: string;
      assignedMachineIds?: string[];
    }
  ) {
    return await withTransaction(async (session) => {
      const exists = await User.findOne({
        $or: [{ email: payload.email.toLowerCase().trim() }, { phoneNumber: payload.phoneNumber.trim() }],
      }).session(session);
      if (exists) throw new Error("User with this email or phone already exists");

      const parentCustomer = await User.findById(customerId).session(session);
      if (!parentCustomer) throw new Error("Customer profile not found");

      const machineIds = payload.assignedMachineIds || [];
      let validatedMachines: any[] = [];
      if (machineIds.length > 0) {
        validatedMachines = await Machine.find({
          _id: { $in: machineIds },
          assignedTo: parentCustomer._id,
          isDeleted: { $ne: true },
        }).session(session);

        if (validatedMachines.length !== machineIds.length) {
          throw new Error("Some machines do not belong to your account");
        }
      }

      const [operator] = await User.create(
        [
          {
            name: payload.name,
            email: payload.email.toLowerCase().trim(),
            phoneNumber: payload.phoneNumber.trim(),
            location: payload.location || parentCustomer.location || "",
            state: parentCustomer.state,
            country: parentCustomer.country,
            role: "operator",
            parent: parentCustomer._id,
            assignedMachines: validatedMachines.map((m) => m._id),
          },
        ],
        { session: session || undefined }
      );

      if (validatedMachines.length > 0) {
        await Machine.updateMany(
          { _id: { $in: validatedMachines.map((m) => m._id) } },
          { $set: { operatorId: operator._id } },
          { session: session || undefined }
        );
      }

      return serializeDoc({
        id: operator._id.toString(),
        name: operator.name,
        email: operator.email,
      });
    });
  }

  static async getOperators(customerId: string) {
    await connectDB();
    const operators = await User.find({
      parent: customerId,
      role: "operator",
      isDeleted: { $ne: true },
    })
      .select("-password -refreshToken -razorpayKeySecret")
      .populate("assignedMachines", "machineId location status")
      .sort({ createdAt: -1 })
      .lean();
    return serializeDoc(operators);
  }

  static async deleteOperator(customerId: string, operatorId: string) {
    return await withTransaction(async (session) => {
      const operator = await User.findOne({
        _id: operatorId,
        parent: customerId,
        role: "operator",
        isDeleted: { $ne: true },
      }).session(session);
      if (!operator) throw new Error("Operator not found");

      await Machine.updateMany(
        { operatorId: operator._id },
        { $set: { operatorId: null } },
        { session: session || undefined }
      );

      operator.isDeleted = true;
      operator.deletedAt = new Date();
      operator.assignedMachines = [];
      operator.refreshToken = null;
      await operator.save({ session: session || undefined });
    });
  }
}
