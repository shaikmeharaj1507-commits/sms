const mongoose = require('mongoose');
const BookIssue = require('../models/BookIssue');
const Book = require('../models/Book');
const LibraryCategory = require('../models/LibraryCategory');
const Student = require('../models/Student');

const checkDbConnection = (res) => {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      success: false,
      message: 'Database is currently disconnected. Please check database connection.',
    });
    return false;
  }
  return true;
};

// -------------------------------------------------------------
// 1. CATALOG MANAGEMENT (Books)
// -------------------------------------------------------------
exports.getBooks = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { search, category } = req.query;
    const query = {};

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { author: { $regex: search, $options: 'i' } },
        { isbn: { $regex: search, $options: 'i' } },
      ];
    }
    if (category && category !== 'ALL') {
      query.category = category;
    }

    const books = await Book.find(query).sort({ title: 1 });

    res.status(200).json({
      success: true,
      count: books.length,
      books,
    });
  } catch (error) {
    next(error);
  }
};

exports.createBook = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { title, author, category, isbn, totalCopies, copies, available, availableCopies, shelfLocation } = req.body;
    if (!title || !author) {
      return res.status(400).json({ success: false, message: 'Book title and author are required.' });
    }

    const resolvedTotal = Math.max(1, Number(totalCopies ?? copies) || 1);
    const resolvedAvailable =
      available !== undefined
        ? Math.max(0, Number(available))
        : availableCopies !== undefined
        ? Math.max(0, Number(availableCopies))
        : resolvedTotal;

    const book = await Book.create({
      title: title.trim(),
      author: author.trim(),
      category: category || 'General',
      isbn: isbn && isbn.trim() ? isbn.trim() : `ISBN-${Date.now().toString().slice(-6)}`,
      totalCopies: resolvedTotal,
      available: resolvedAvailable,
      shelfLocation: shelfLocation || 'Shelf A-1',
      institutionId: req.user?.institutionId,
    });

    res.status(201).json({
      success: true,
      message: 'Book added to catalog successfully!',
      book,
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteBook = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;
    await Book.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Book deleted from catalog.' });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 2. CATEGORIES MANAGEMENT
// -------------------------------------------------------------
exports.getCategories = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const categories = await LibraryCategory.find().sort({ name: 1 });
    const books = await Book.find();

    // Compute live book counts per category
    const categorized = categories.map((cat) => {
      const count = books.filter(
        (b) => (b.category || '').toLowerCase().trim() === cat.name.toLowerCase().trim()
      ).length;
      return {
        _id: cat._id,
        name: cat.name,
        code: cat.code,
        description: cat.description,
        shelfLocation: cat.shelfLocation,
        bookCount: count,
        createdAt: cat.createdAt,
      };
    });

    res.status(200).json({
      success: true,
      count: categorized.length,
      categories: categorized,
    });
  } catch (error) {
    next(error);
  }
};

exports.createCategory = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { name, code, description, shelfLocation } = req.body;
    if (!name || !code) {
      return res.status(400).json({ success: false, message: 'Category name and classification code are required.' });
    }

    const cat = await LibraryCategory.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description ? description.trim() : '',
      shelfLocation: shelfLocation ? shelfLocation.trim() : 'Zone A',
      institutionId: req.user?.institutionId,
    });

    res.status(201).json({
      success: true,
      message: 'Category created successfully!',
      category: cat,
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteCategory = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;
    await LibraryCategory.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Category removed successfully.' });
  } catch (error) {
    next(error);
  }
};

exports.deleteIssue = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;
    await BookIssue.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Issue record removed successfully.' });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 3. CIRCULATION & ISSUES (Issue & Return, Issued, Overdue, Lost, Damaged)
// -------------------------------------------------------------
exports.getIssues = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const userRole = req.user?.role;
    const userEmail = (req.user?.studentEmail || req.user?.email || '').toLowerCase().trim();

    const todayStr = new Date().toISOString().split('T')[0];

    // Automatically detect and update overdue statuses for any active ISSUED books past due date
    const overdueCandidates = await BookIssue.find({
      status: 'ISSUED',
      dueDate: { $lt: todayStr },
    });

    for (const c of overdueCandidates) {
      const dueTime = new Date(c.dueDate).getTime();
      const nowTime = new Date().getTime();
      const diffDays = Math.max(1, Math.floor((nowTime - dueTime) / (1000 * 60 * 60 * 24)));
      const fineAmount = diffDays * 5; // standard fine ₹5 / day

      c.status = 'OVERDUE';
      c.fine = fineAmount;
      if (c.fineStatus === 'NONE') {
        c.fineStatus = 'UNPAID';
        c.penaltyReason = `Overdue return (${diffDays} days past deadline)`;
      }
      await c.save();
    }

    const query = {};

    if (userRole === 'STUDENT' || userRole === 'PARENT') {
      // Students/parents see only their own issues
      query.studentEmail = { $regex: new RegExp(`^${userEmail.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}$`, 'i') };
    } else {
      // Staff view with filters
      const { search, status, category, fineStatus } = req.query;
      if (search) {
        query.$or = [
          { bookTitle: { $regex: search, $options: 'i' } },
          { studentName: { $regex: search, $options: 'i' } },
          { rollNo: { $regex: search, $options: 'i' } },
          { accessionNo: { $regex: search, $options: 'i' } },
        ];
      }
      if (status && status !== 'ALL') {
        if (status === 'LOST_DAMAGED') {
          query.status = { $in: ['LOST', 'DAMAGED'] };
        } else {
          query.status = status;
        }
      }
      if (category && category !== 'ALL') {
        query.category = category;
      }
      if (fineStatus && fineStatus !== 'ALL') {
        query.fineStatus = fineStatus;
      }
    }

    const issues = await BookIssue.find(query).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: issues.length,
      issues,
    });
  } catch (error) {
    next(error);
  }
};

// Issue Book to Student
exports.createIssue = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const {
      bookTitle,
      author,
      category,
      accessionNo,
      isbn,
      studentName,
      studentEmail,
      rollNo,
      gradeClass,
      section,
      issueDate,
      dueDate,
    } = req.body;

    if (!bookTitle || !studentName) {
      return res.status(400).json({
        success: false,
        message: 'Book title and student name are required to register book issue.',
      });
    }

    let resolvedEmail = studentEmail ? studentEmail.toLowerCase().trim() : '';
    let resolvedRoll = rollNo || '';
    let resolvedClass = gradeClass || '';
    let resolvedSection = section || '';

    // If email is missing, look up student in database
    if (!resolvedEmail) {
      const stu = await Student.findOne({
        $or: [
          { name: { $regex: new RegExp(`^${studentName.trim()}$`, 'i') } },
          { rollNo: resolvedRoll },
        ],
      });
      if (stu) {
        resolvedEmail = stu.email;
        resolvedRoll = resolvedRoll || stu.rollNo;
        resolvedClass = resolvedClass || stu.gradeClass;
        resolvedSection = resolvedSection || stu.section;
      } else {
        resolvedEmail = '';
      }
    }

    const issue = await BookIssue.create({
      accessionNo: accessionNo ? accessionNo.trim() : `ACC-${Math.floor(1000 + Math.random() * 9000)}`,
      bookTitle: bookTitle.trim(),
      author: author ? author.trim() : 'Library Catalog',
      category: category ? category.trim() : 'General',
      isbn: isbn ? isbn.trim() : '',
      studentName: studentName.trim(),
      studentEmail: resolvedEmail,
      rollNo: resolvedRoll || '',
      gradeClass: resolvedClass || '',
      section: resolvedSection || '',
      issueDate: issueDate || new Date().toISOString().split('T')[0],
      dueDate: dueDate || (() => {
        const d = new Date();
        d.setDate(d.getDate() + 14);
        return d.toISOString().split('T')[0];
      })(),
      status: 'ISSUED',
      fine: 0,
      fineStatus: 'NONE',
      issuedBy: req.user?.name || 'Chief Librarian',
      institutionId: req.user?.institutionId,
    });

    // Deduct available copies in catalog if found
    await Book.findOneAndUpdate(
      { title: { $regex: new RegExp(`^${bookTitle.trim()}$`, 'i') }, available: { $gt: 0 } },
      { $inc: { available: -1 } }
    ).catch(() => {});

    res.status(201).json({
      success: true,
      message: `Book '${bookTitle}' successfully registered and issued to ${studentName}!`,
      issue,
    });
  } catch (error) {
    next(error);
  }
};

// Process Return
exports.returnIssue = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const issue = await BookIssue.findById(req.params.id);
    if (!issue) {
      return res.status(404).json({ success: false, message: 'Book issue record not found.' });
    }

    const todayStr = new Date().toISOString().split('T')[0];
    issue.status = 'RETURNED';
    issue.returnDate = todayStr;

    // If fine was paid or none, settle fine
    if (issue.fine === 0) {
      issue.fineStatus = 'NONE';
    }

    await issue.save();

    // Increment available copies in catalog
    await Book.findOneAndUpdate(
      { title: { $regex: new RegExp(`^${issue.bookTitle}$`, 'i') } },
      { $inc: { available: 1 } }
    ).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Book '${issue.bookTitle}' returned successfully.`,
      issue,
    });
  } catch (error) {
    next(error);
  }
};

// Renew / Extend Loan
exports.renewIssue = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const issue = await BookIssue.findById(req.params.id);
    if (!issue) {
      return res.status(404).json({ success: false, message: 'Book issue record not found.' });
    }

    const { days = 14 } = req.body;
    const currentDue = new Date(issue.dueDate || Date.now());
    currentDue.setDate(currentDue.getDate() + Number(days));
    const newDueDate = currentDue.toISOString().split('T')[0];

    issue.dueDate = newDueDate;
    issue.status = 'ISSUED';
    issue.fine = 0;
    issue.fineStatus = 'NONE';
    issue.renewCount = (issue.renewCount || 0) + 1;
    await issue.save();

    res.status(200).json({
      success: true,
      message: `Book loan extended by ${days} days. New due date: ${newDueDate}`,
      issue,
    });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 4. LOST & DAMAGED BOOKS
// -------------------------------------------------------------
exports.markCondition = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { condition, penaltyAmount, remarks } = req.body;
    if (!['LOST', 'DAMAGED'].includes(condition)) {
      return res.status(400).json({ success: false, message: "Condition must be 'LOST' or 'DAMAGED'." });
    }

    const issue = await BookIssue.findById(req.params.id);
    if (!issue) {
      return res.status(404).json({ success: false, message: 'Issue record not found.' });
    }

    issue.status = condition;
    issue.fine = penaltyAmount !== undefined ? Number(penaltyAmount) : (condition === 'LOST' ? 500 : 150);
    issue.fineStatus = issue.fine > 0 ? 'UNPAID' : 'NONE';
    issue.penaltyReason = condition === 'LOST' ? 'Lost Book Replacement Fee' : 'Book Damage Assessment Fee';
    issue.remarks = remarks || `Reported as ${condition.toLowerCase()} during institutional audit`;
    await issue.save();

    res.status(200).json({
      success: true,
      message: `Book '${issue.bookTitle}' marked as ${condition}. Penalty assessed: ₹${issue.fine}`,
      issue,
    });
  } catch (error) {
    next(error);
  }
};

// Directly report lost/damaged book (without prior active checkout)
exports.createIncident = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { bookTitle, accessionNo, studentName, studentEmail, rollNo, condition, penaltyAmount, remarks } = req.body;
    if (!bookTitle || !studentName) {
      return res.status(400).json({ success: false, message: 'Book title and student name are required.' });
    }

    const cleanRoll = String(rollNo || '').trim();
    const matchedStudent = cleanRoll
      ? await Student.findOne({ $or: [{ rollNo: cleanRoll }, { studentId: cleanRoll }] }).lean()
      : null;

    const issue = await BookIssue.create({
      accessionNo: accessionNo ? accessionNo.trim() : `ACC-${Math.floor(1000 + Math.random() * 9000)}`,
      bookTitle: bookTitle.trim(),
      studentName: matchedStudent?.name || studentName.trim(),
      studentEmail: studentEmail ? studentEmail.toLowerCase().trim() : (matchedStudent?.email || ''),
      rollNo: cleanRoll || matchedStudent?.rollNo || '',
      gradeClass: matchedStudent?.gradeClass || '',
      section: matchedStudent?.section || '',
      issueDate: new Date().toISOString().split('T')[0],
      dueDate: new Date().toISOString().split('T')[0],
      status: condition === 'LOST' ? 'LOST' : 'DAMAGED',
      fine: penaltyAmount !== undefined ? Number(penaltyAmount) : 300,
      fineStatus: 'UNPAID',
      penaltyReason: condition === 'LOST' ? 'Lost Book Replacement Penalty' : 'Damage Compensation',
      remarks: remarks || `Reported ${condition.toLowerCase()}`,
      issuedBy: req.user?.name || 'Chief Librarian',
      institutionId: req.user?.institutionId,
    });

    res.status(201).json({
      success: true,
      message: `Incident recorded: ${condition} book registered.`,
      issue,
    });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 5. FINE MANAGEMENT
// -------------------------------------------------------------
exports.getFines = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { status, search } = req.query;
    const query = {
      $or: [
        { fine: { $gt: 0 } },
        { fineStatus: { $in: ['UNPAID', 'PAID', 'WAIVED'] } },
      ],
    };

    if (status && status !== 'ALL') {
      query.fineStatus = status;
    }
    if (search) {
      query.$and = [
        {
          $or: [
            { studentName: { $regex: search, $options: 'i' } },
            { bookTitle: { $regex: search, $options: 'i' } },
            { rollNo: { $regex: search, $options: 'i' } },
          ],
        },
      ];
    }

    const fines = await BookIssue.find(query).sort({ updatedAt: -1 });

    const totalAssessed = fines.reduce((sum, f) => sum + (f.fine || 0), 0);
    const totalCollected = fines.filter((f) => f.fineStatus === 'PAID').reduce((sum, f) => sum + (f.fine || 0), 0);
    const totalPending = fines.filter((f) => f.fineStatus === 'UNPAID').reduce((sum, f) => sum + (f.fine || 0), 0);
    const totalWaived = fines.filter((f) => f.fineStatus === 'WAIVED').reduce((sum, f) => sum + (f.fine || 0), 0);

    res.status(200).json({
      success: true,
      count: fines.length,
      stats: {
        totalAssessed,
        totalCollected,
        totalPending,
        totalWaived,
      },
      fines,
    });
  } catch (error) {
    next(error);
  }
};

exports.collectFine = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const issue = await BookIssue.findById(req.params.id);
    if (!issue) {
      return res.status(404).json({ success: false, message: 'Fine record not found.' });
    }

    const receiptNo = `REC-LIB-${Date.now().toString().slice(-5)}`;
    issue.fineStatus = 'PAID';
    issue.receiptNo = receiptNo;
    issue.settledDate = new Date().toISOString().split('T')[0];
    await issue.save();

    res.status(200).json({
      success: true,
      message: `Fine of ₹${issue.fine} collected successfully. Receipt: ${receiptNo}`,
      receiptNo,
      issue,
    });
  } catch (error) {
    next(error);
  }
};

exports.waiveFine = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { reason } = req.body;
    const issue = await BookIssue.findById(req.params.id);
    if (!issue) {
      return res.status(404).json({ success: false, message: 'Fine record not found.' });
    }

    issue.fineStatus = 'WAIVED';
    issue.remarks = reason ? `Waived: ${reason}` : 'Waived by administrative authorization';
    issue.settledDate = new Date().toISOString().split('T')[0];
    await issue.save();

    res.status(200).json({
      success: true,
      message: `Fine of ₹${issue.fine} waived successfully.`,
      issue,
    });
  } catch (error) {
    next(error);
  }
};

// -------------------------------------------------------------
// 6. REPORTS & ANALYTICS
// -------------------------------------------------------------
exports.getAnalytics = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const [books, issues, categories, students] = await Promise.all([
      Book.find(),
      BookIssue.find(),
      LibraryCategory.find(),
      Student.find(),
    ]);

    const totalBooks = books.length;
    const totalCopies = books.reduce((sum, b) => sum + (b.totalCopies || 1), 0);
    const availableCopies = books.reduce((sum, b) => sum + (b.available || 0), 0);

    const activeLoans = issues.filter((i) => i.status === 'ISSUED').length;
    const overdueCount = issues.filter((i) => i.status === 'OVERDUE').length;
    const returnedCount = issues.filter((i) => i.status === 'RETURNED').length;
    const lostDamagedCount = issues.filter((i) => i.status === 'LOST' || i.status === 'DAMAGED').length;

    // Fines metrics
    const totalFineAssessed = issues.reduce((sum, i) => sum + (i.fine || 0), 0);
    const totalFineCollected = issues.filter((i) => i.fineStatus === 'PAID').reduce((sum, i) => sum + (i.fine || 0), 0);
    const totalFinePending = issues.filter((i) => i.fineStatus === 'UNPAID').reduce((sum, i) => sum + (i.fine || 0), 0);

    // Distribution by category
    const categoryStats = categories.map((cat) => {
      const bookCount = books.filter(
        (b) => (b.category || '').toLowerCase().trim() === cat.name.toLowerCase().trim()
      ).length;
      const loanCount = issues.filter(
        (i) => (i.category || '').toLowerCase().trim() === cat.name.toLowerCase().trim()
      ).length;
      return {
        name: cat.name,
        code: cat.code,
        bookCount,
        loanCount,
      };
    });

    res.status(200).json({
      success: true,
      metrics: {
        totalBooks,
        totalCopies,
        availableCopies,
        activeLoans,
        overdueCount,
        returnedCount,
        lostDamagedCount,
        totalRegisteredMembers: students.length,
        totalFineAssessed,
        totalFineCollected,
        totalFinePending,
      },
      analytics: {
        totalBooks,
        totalCopies,
        availableCopies,
        totalIssued: activeLoans,
        totalOverdue: overdueCount,
        totalFinesCollected: totalFineCollected,
      },
      categoryStats,
    });
  } catch (error) {
    next(error);
  }
};
